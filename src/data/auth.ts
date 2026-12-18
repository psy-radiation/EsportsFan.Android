import { ApiError, apiOrigin, createClient } from "./http";

export type Account = {
  id: string;
  userName: string | null;
  email: string | null;
};
export type LoginInput = { email: string; password: string };
type Token = { accessToken: string; expiresAt: string };
type LoginResponse = Token & { user: Account };

function account(value: unknown): Account {
  if (
    value &&
    typeof value === "object" &&
    "id" in value &&
    typeof value.id === "string" &&
    value.id &&
    "userName" in value &&
    (typeof value.userName === "string" || value.userName === null) &&
    "email" in value &&
    (typeof value.email === "string" || value.email === null)
  ) {
    return { id: value.id, userName: value.userName, email: value.email };
  }
  throw new Error("Invalid account response");
}

function token(value: unknown): value is Token {
  return (
    !!value &&
    typeof value === "object" &&
    "accessToken" in value &&
    typeof value.accessToken === "string" &&
    !!value.accessToken &&
    "expiresAt" in value &&
    typeof value.expiresAt === "string" &&
    Number.isFinite(Date.parse(value.expiresAt))
  );
}

function loginResponse(value: unknown): LoginResponse {
  if (!token(value) || !("user" in value))
    throw new Error("Invalid login response");
  return {
    accessToken: value.accessToken,
    expiresAt: value.expiresAt,
    user: account(value.user),
  };
}

export interface AuthRepository {
  login(input: LoginInput): Promise<LoginResponse>;
  me(): Promise<Account>;
}

export function createAuthRepository(
  client: ReturnType<typeof createClient>,
): AuthRepository {
  return {
    login: (input) =>
      client.request("/api/mobile/auth/login", loginResponse, { body: input }),
    me: () => client.request("/api/mobile/auth/me", account, { member: true }),
  };
}

export type Session = { user: Account; expiresAt: number };

export function createSession(
  baseUrl: string,
  store: {
    read(): Promise<string | null>;
    write(value: string): Promise<void>;
    clear(): Promise<void>;
  },
  fetchRequest: typeof fetch,
) {
  let accessToken: string | null = null;
  const auth = createAuthRepository(
    createClient(baseUrl, () => accessToken, fetchRequest),
  );

  async function clear() {
    accessToken = null;
    await store.clear();
  }

  return {
    clear,
    currentToken: () => accessToken,
    async signIn(input: LoginInput): Promise<Session> {
      const origin = apiOrigin(baseUrl);
      const response = await auth.login(input);
      const expiresAt = Date.parse(response.expiresAt);
      if (expiresAt <= Date.now()) throw new Error("Expired login response");
      const { accessToken: jwt, expiresAt: expiry, user } = response;
      await store.write(
        JSON.stringify({ origin, accessToken: jwt, expiresAt: expiry }),
      );
      accessToken = jwt;
      return { user, expiresAt };
    },
    async restore(): Promise<Session | null> {
      const raw = await store.read();
      if (!raw) return null;
      let saved: unknown;
      try {
        saved = JSON.parse(raw);
      } catch {
        /* Discard unreadable credentials below. */
      }
      if (!token(saved) || !("origin" in saved)) {
        await clear();
        return null;
      }
      if (
        saved.origin !== apiOrigin(baseUrl) ||
        Date.parse(saved.expiresAt) <= Date.now()
      ) {
        await clear();
        return null;
      }
      accessToken = saved.accessToken;
      try {
        const user = await auth.me();
        const expiresAt = Date.parse(saved.expiresAt);
        if (expiresAt > Date.now()) return { user, expiresAt };
      } catch (error) {
        accessToken = null;
        if (!(error instanceof ApiError && error.status === 401)) throw error;
      }
      await clear();
      return null;
    },
  };
}
