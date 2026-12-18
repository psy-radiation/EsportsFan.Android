import {
  createContext,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { View } from "react-native";
import { vars } from "nativewind";
import * as SecureStore from "expo-secure-store";
import palettes from "./palettes.json";

type Mode = keyof typeof palettes;
const key = "esports-fan.theme";
export const nextMode = (mode: Mode): Mode =>
  mode === "light" ? "dark" : "light";
const Theme = createContext<{
  mode: Mode;
  colors: typeof palettes.light;
  toggle: () => void;
} | null>(null);
export function useTheme() {
  const value = useContext(Theme);
  if (!value) throw new Error("Missing ThemeProvider");
  return value;
}
function variables(mode: Mode) {
  return vars(
    Object.fromEntries(
      Object.entries(palettes[mode]).map(([name, color]) => [
        "--theme-" + name,
        color,
      ]),
    ),
  );
}
const styles = { light: variables("light"), dark: variables("dark") };
export function ThemeProvider({ children }: PropsWithChildren) {
  const [mode, setMode] = useState<Mode>();
  useEffect(() => {
    SecureStore.getItemAsync(key)
      .then((value) => setMode(value === "dark" ? "dark" : "light"))
      .catch(() => setMode("light"));
  }, []);
  if (!mode) return null;
  function toggle() {
    const next = nextMode(mode!);
    setMode(next);
    void SecureStore.setItemAsync(key, next).catch(() => {
      /* Keep the session preference. */
    });
  }
  return (
    <Theme.Provider value={{ mode, colors: palettes[mode], toggle }}>
      <View style={[{ flex: 1 }, styles[mode]]}>{children}</View>
    </Theme.Provider>
  );
}
