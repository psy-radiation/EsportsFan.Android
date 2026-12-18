import { useCallback, useEffect, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "../AuthProvider";
import { ApiError } from "../data/http";
import { football } from "../data/mobileMatches";
import {
  mergeFootballPage,
  type FootballPage,
  type FootballSummary,
  type FootballTab,
} from "../data/football";
import { Button, Empty, Failure, Loading } from "./common";
import { Logo } from "./Logo";

type Operation = "initial" | "refresh" | "more";
type Feed = {
  key: string;
  page?: FootballPage;
  busy?: Operation;
  failure?: Operation;
  unavailable?: boolean;
};

export function useFootballFeed(enabled: boolean) {
  const { state: auth } = useAuth();
  const account = auth.status === "member" ? auth.session.user.id : "";
  const [tab, setTab] = useState<FootballTab>("active");
  const [competitionId, selectCompetition] = useState<number>();
  const [competitions, setCompetitions] = useState<
    FootballPage["competitions"]
  >([]);
  const key = [account, tab, competitionId].join("/");
  const [feed, setFeed] = useState<Feed>({ key, busy: "initial" });
  const pending = useRef<AbortController | null>(null);
  const request = useCallback(
    async (mode: Operation, previous?: FootballPage) => {
      if (
        !enabled ||
        (mode === "more" && (pending.current || !previous?.nextCursor))
      )
        return;
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      setFeed({ key, page: previous, busy: mode });
      try {
        const cursor =
          mode === "more" ? (previous?.nextCursor ?? undefined) : undefined;
        const incoming = await football.list(
          { tab, competitionId, cursor },
          controller.signal,
        );
        if (controller.signal.aborted) return;
        setCompetitions(incoming.competitions);
        if (
          competitionId !== undefined &&
          !incoming.competitions.some((item) => item.id === competitionId)
        ) {
          selectCompetition(undefined);
        }
        setFeed({
          key,
          page: mergeFootballPage(
            cursor ? (previous?.items ?? []) : [],
            incoming,
          ),
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        const unavailable = error instanceof ApiError && error.status === 404;
        setFeed({
          key,
          page: unavailable ? undefined : previous,
          failure: mode,
          unavailable,
        });
      } finally {
        if (pending.current === controller) pending.current = null;
      }
    },
    [enabled, key, competitionId, tab],
  );

  useEffect(() => {
    void request("initial");
    return () => pending.current?.abort();
  }, [request]);

  const current: Feed = feed.key === key ? feed : { key, busy: "initial" };
  const firstFocus = useRef(true);
  const onReturn = useRef(() => {});
  onReturn.current = () => {
    if (current.page) void request("refresh", current.page);
  };
  useFocusEffect(
    useCallback(() => {
      if (!firstFocus.current) onReturn.current();
      firstFocus.current = false;
    }, []),
  );

  return {
    ...current,
    tab,
    setTab,
    competitionId,
    selectCompetition,
    competitions,
    load: (mode: "refresh" | "more") => request(mode, current.page),
  };
}

const day = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});
const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});
const live = new Set(["inPlay", "paused", "extraTime", "penaltyShootout"]);

function FootballRow({ match }: { match: FootballSummary }) {
  const kickoff = new Date(match.scheduledAtUtc);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Open football match details"
      onPress={() =>
        router.push({
          pathname: "/matches/[id]",
          params: { id: String(match.matchId), source: "football" },
        })
      }
      className="flex-row items-stretch border-t border-border p-3 active:bg-background"
    >
      <View className="flex-1 min-w-0 gap-1 pr-3">
        {match.teams.map((team, index) => (
          <View key={index} className="flex-row items-center gap-2">
            <Logo
              name={team?.name}
              url={team?.imageUrl}
              fallback={team?.fallback}
            />
            <Text className="flex-1 text-body font-bold text-text">
              {team?.name ?? (index === 0 ? "Home TBD" : "Away TBD")}
            </Text>
            {match.scores && (
              <Text className="text-body font-bold tabular-nums text-text">
                {index === 0 ? match.scores.first : match.scores.second}
              </Text>
            )}
          </View>
        ))}
        <Text numberOfLines={2} className="text-meta text-muted-text">
          {match.competition.name}
        </Text>
        {match.predictions.length > 0 && (
          <Text className="text-meta font-semibold text-link">
            {match.predictions.length} saved{" "}
            {match.predictions.length === 1 ? "pick" : "picks"}
          </Text>
        )}
      </View>
      <View className="min-w-[76px] max-w-[38%] items-end justify-center border-l border-border pl-2">
        <Text
          className={
            live.has(match.status)
              ? "text-meta font-bold text-link text-right"
              : "text-meta text-muted-text text-right"
          }
        >
          {match.statusLabel}
        </Text>
        {match.status !== "scheduled" && (
          <>
            <Text className="text-body font-semibold tabular-nums text-text">
              {clock.format(kickoff)}
            </Text>
            <Text className="text-meta text-muted-text">
              {day.format(kickoff)}
            </Text>
          </>
        )}
      </View>
    </Pressable>
  );
}

export function FootballFeed({
  feed,
}: {
  feed: ReturnType<typeof useFootballFeed>;
}) {
  const [expanded, setExpanded] = useState(false);
  const competition = feed.competitions.find(
    (item) => item.id === feed.competitionId,
  );
  return (
    <>
      <View className="flex-row border-b border-border">
        {(["active", "completed"] as const).map((tab) => (
          <Pressable
            key={tab}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab === feed.tab }}
            onPress={() => feed.setTab(tab)}
            className="flex-1 min-h-[48px] justify-center items-center"
          >
            <Text
              className={
                tab === feed.tab ? "font-bold text-link" : "text-muted-text"
              }
            >
              {tab === "active" ? "Fixtures" : "Results"}
            </Text>
          </Pressable>
        ))}
      </View>
      {feed.competitions.length > 0 && !feed.unavailable && (
        <View className="px-3">
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            accessibilityLabel="Competition filter"
            onPress={() => setExpanded(!expanded)}
            className="min-h-[48px] flex-row items-center justify-between gap-2"
          >
            <Text className="flex-1 text-body font-semibold text-text">
              {competition?.name ?? "All competitions"}
            </Text>
            <Text className="text-meta font-semibold text-link">
              {expanded ? "Close ▴" : "Filter ▾"}
            </Text>
          </Pressable>
          {expanded && (
            <View className="pb-2 flex-row flex-wrap gap-1">
              {[
                { id: undefined, name: "All competitions" },
                ...feed.competitions,
              ].map((item) => (
                <Pressable
                  key={item.id ?? "all"}
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: item.id === feed.competitionId,
                  }}
                  onPress={() => {
                    feed.selectCompetition(item.id);
                    setExpanded(false);
                  }}
                  className={
                    item.id === feed.competitionId
                      ? "min-h-[48px] justify-center rounded-panel bg-accent px-2"
                      : "min-h-[48px] justify-center rounded-panel bg-background px-2"
                  }
                >
                  <Text
                    className={
                      item.id === feed.competitionId
                        ? "font-semibold text-on-accent"
                        : "text-text"
                    }
                  >
                    {item.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}
      {feed.failure && feed.failure !== "more" && (
        <Failure
          message={
            feed.unavailable
              ? "Football is unavailable."
              : feed.page
                ? "Could not refresh. Showing previous fixtures."
                : "Could not load football fixtures."
          }
          retry={() => feed.load("refresh")}
        />
      )}
      {!feed.page && feed.busy && <Loading message="Loading football…" />}
      {feed.page?.items.length === 0 && !feed.failure && (
        <Empty
          message={
            feed.tab === "completed"
              ? "No football results to show."
              : "No football fixtures to show."
          }
        />
      )}
      {feed.page?.items.map((match) => (
        <FootballRow key={match.matchId} match={match} />
      ))}
      {feed.failure === "more" ? (
        <Failure
          message="Could not load more football fixtures."
          retry={() => feed.load("more")}
        />
      ) : feed.busy === "more" ? (
        <Loading message="Loading more fixtures…" />
      ) : feed.page?.nextCursor && !feed.busy && !feed.failure ? (
        <View className="p-3">
          <Button label="Load more" onPress={() => feed.load("more")} />
        </View>
      ) : null}
    </>
  );
}
