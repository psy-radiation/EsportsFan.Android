import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { AppState } from "react-native";
import type { LoginInput, Session } from "./data/auth";
import { session } from "./data/session";

type State =
  | { status: "checking" | "guest" }
  | { status: "restoreError" | "clearError" }
  | { status: "member"; session: Session };

const Auth = createContext<{
  state: State;
  signIn(input: LoginInput): Promise<void>;
  signOut(): Promise<void>;
  restore(): Promise<void>;
} | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [state, setState] = useState<State>({ status: "checking" });
  const busy = useRef(false);

  const restore = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setState({ status: "checking" });
    try {
      const restored = await session.restore();
      setState(
        restored
          ? { status: "member", session: restored }
          : { status: "guest" },
      );
    } catch {
      setState({ status: "restoreError" });
    } finally {
      busy.current = false;
    }
  }, []);

  async function signIn(input: LoginInput) {
    if (busy.current) return;
    busy.current = true;
    try {
      setState({ status: "member", session: await session.signIn(input) });
    } finally {
      busy.current = false;
    }
  }

  const signOut = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    setState({ status: "checking" });
    try {
      await session.clear();
      setState({ status: "guest" });
    } catch {
      setState({ status: "clearError" });
    } finally {
      busy.current = false;
    }
  }, []);

  useEffect(() => {
    void restore();
  }, [restore]);
  useEffect(() => {
    if (state.status !== "member") return;
    const remaining = () => state.session.expiresAt - Date.now();
    const timer = setTimeout(() => void signOut(), Math.max(0, remaining()));
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active" && remaining() <= 0) void signOut();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [state, signOut]);

  return (
    <Auth.Provider value={{ state, restore, signIn, signOut }}>
      {children}
    </Auth.Provider>
  );
}

export function useAuth() {
  const auth = useContext(Auth);
  if (!auth) throw new Error("Missing AuthProvider");
  return auth;
}
