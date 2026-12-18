import { useEffect, useState, useCallback, useRef } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "./AuthProvider";
import { matches } from "./data/mobileMatches";
import { mergePage, type MatchPage } from "./data/matches";
import type { FeedQuery } from "./data/repositories";

type Operation = "initial" | "refresh" | "more";
type FeedState = {
  key: string;
  page?: MatchPage;
  busy?: Operation;
  error?: Operation;
};

export function useMatchFeed(
  tab: FeedQuery["tab"] | null,
  gameKey: FeedQuery["gameKey"],
  minTier: number,
) {
  const { state: auth } = useAuth();
  const memberId = auth.status === "member" ? auth.session.user.id : "";
  const key = [memberId, tab, gameKey, minTier].join("/");
  const [state, setState] = useState<FeedState>({ key, busy: "initial" });
  const pending = useRef<AbortController | null>(null);
  const request = useCallback(
    async (operation: Operation, previous?: MatchPage) => {
      if (tab === null) return;
      if (
        operation === "more" &&
        (pending.current || previous?.nextOffset == null)
      )
        return;
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      setState({ key, page: previous, busy: operation });
      try {
        const offset = operation === "more" ? (previous?.nextOffset ?? 0) : 0;
        const page = await matches.list(
          {
            tab,
            gameKey,
            minTier,
            offset,
            limit:
              operation === "refresh"
                ? Math.min(50, Math.max(20, previous?.items.length ?? 0))
                : 20,
          },
          controller.signal,
        );
        if (!controller.signal.aborted)
          setState({
            key,
            page: mergePage(offset ? (previous?.items ?? []) : [], page),
          });
      } catch {
        if (!controller.signal.aborted)
          setState({ key, page: previous, error: operation });
      } finally {
        if (pending.current === controller) pending.current = null;
      }
    },
    [key, tab, gameKey, minTier],
  );

  useEffect(() => {
    void request("initial");
    return () => pending.current?.abort();
  }, [request]);

  const current: FeedState =
    state.key === key ? state : { key, busy: "initial" };
  const hasFocused = useRef(false);
  const onReturn = useRef(() => {});
  onReturn.current = () => {
    if (current.page) void request("refresh", current.page);
  };
  useFocusEffect(
    useCallback(() => {
      if (hasFocused.current) onReturn.current();
      hasFocused.current = true;
    }, []),
  );
  return {
    ...current,
    load: (operation: "refresh" | "more") => request(operation, current.page),
  };
}
