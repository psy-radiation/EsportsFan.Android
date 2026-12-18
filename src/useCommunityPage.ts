import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthProvider";
import { ApiError } from "./data/http";

type Page<T> = { items: T[]; next: number | null };
type State<T> = {
  loadKey: string;
  page?: Page<T>;
  status: "loading" | "refreshing" | "more" | "ready" | "error";
  error?: string;
  failedMore?: boolean;
};

export function useCommunityPage<T>(
  loadKey: string,
  first: number,
  fetchPage: (cursor: number, signal: AbortSignal) => Promise<Page<T>>,
  identity: (item: T) => string,
) {
  const { signOut } = useAuth();
  const [snapshot, setSnapshot] = useState<State<T>>({
    loadKey,
    status: "loading",
  });
  const current =
    loadKey === snapshot.loadKey
      ? snapshot
      : { loadKey, status: "loading" as const };
  const pending = useRef<AbortController | null>(null);
  const request = useCallback(
    async (mode: "loading" | "refreshing" | "more", previous?: Page<T>) => {
      const cursor = mode === "more" ? previous?.next : first;
      if (cursor == null || (mode === "more" && pending.current)) return;
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      setSnapshot({ loadKey, page: previous, status: mode });
      try {
        const result = await fetchPage(cursor, controller.signal);
        if (controller.signal.aborted) return;
        const merged = new Map(
          (mode === "more" ? previous?.items : [])?.map((item) => [
            identity(item),
            item,
          ]),
        );
        for (const item of result.items) merged.set(identity(item), item);
        setSnapshot({
          loadKey,
          page: { items: [...merged.values()], next: result.next },
          status: "ready",
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        if (error instanceof ApiError && error.status === 401) {
          await signOut();
          return;
        }
        const missing = error instanceof ApiError && error.status === 404;
        setSnapshot({
          loadKey,
          page: missing ? undefined : previous,
          status: "error",
          failedMore: mode === "more" && !missing,
          error: missing
            ? "This member is unavailable."
            : mode === "more"
              ? "Could not load more results."
              : "Could not load this section.",
        });
      } finally {
        if (pending.current === controller) pending.current = null;
      }
    },
    [fetchPage, first, identity, loadKey, signOut],
  );
  useEffect(() => {
    void request("loading");
    return () => pending.current?.abort();
  }, [request]);
  return {
    ...current,
    refresh: () => request("refreshing", current.page),
    more: () => request("more", current.page),
    retry: () =>
      request(current.failedMore ? "more" : "refreshing", current.page),
  };
}
