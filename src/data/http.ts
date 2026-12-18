export type Problem = {
  title?: string;
  code?: string;
  errors?: Record<string, string[]>;
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public problem?: Problem,
  ) {
    super(`Request failed (${status})`);
  }
}

export function apiOrigin(value: string) {
  const url = new URL(value);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.pathname !== "/" ||
    url.search ||
    url.hash
  ) {
    throw new Error("Expected an HTTPS API origin");
  }
  return url.origin;
}

export function createClient(
  origin: string,
  accessToken: () => string | null,
  requestFetch: typeof fetch,
) {
  return {
    async request<T>(
      path: string,
      decode: (value: unknown) => T,
      options: {
        member?: boolean | "optional";
        method?: "PUT" | "DELETE";
        body?: object;
        signal?: AbortSignal;
      } = {},
    ): Promise<T> {
      const base = apiOrigin(origin);
      const url = new URL(path, base);
      if (url.origin !== base || url.username || url.password) {
        throw new Error("Unexpected API origin");
      }

      const headers: Record<string, string> = {
        Accept: "application/json, application/problem+json",
      };
      if (options.body) headers["Content-Type"] = "application/json";
      if (options.member) {
        const token = accessToken();
        if (!token && options.member === true) throw new ApiError(401);
        if (token) headers.Authorization = "Bearer " + token;
      }

      const controller = new AbortController();
      const cancel = () => controller.abort();
      if (options.signal?.aborted) cancel();
      options.signal?.addEventListener("abort", cancel);
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const response = await requestFetch(url.href, {
          method: options.method ?? (options.body ? "POST" : "GET"),
          body: options.body ? JSON.stringify(options.body) : undefined,
          headers,
          signal: controller.signal,
          credentials: "omit",
          redirect: "error",
        });
        const mime = response.headers
          .get("content-type")
          ?.split(";")[0]
          .trim()
          .toLowerCase();
        if (!response.ok) {
          const problem =
            mime === "application/problem+json"
              ? await response.json().catch(() => undefined)
              : undefined;
          throw new ApiError(response.status, problem);
        }
        if (options.method === "DELETE" && response.status === 204)
          return decode(undefined);
        if (mime !== "application/json")
          throw new Error("Expected a JSON response");
        return decode(await response.json());
      } finally {
        clearTimeout(timeout);
        options.signal?.removeEventListener("abort", cancel);
      }
    },
  };
}
