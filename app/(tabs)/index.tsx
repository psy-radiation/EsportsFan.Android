import { useState } from "react";
import {
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { games, tiers, type Game } from "@/data/models";
import { useMatchFeed } from "@/useMatches";
import { useTheme } from "@/theme";
import { MatchRow } from "@/ui/MatchRow";
import { FootballFeed, useFootballFeed } from "@/ui/FootballFeed";
import { Panel, Loading, Failure, Empty, Button } from "@/ui/common";

const sections = [
  ["running", "In progress"],
  ["scheduled", "Upcoming"],
  ["postponed", "Postponed"],
] as const;
const tabs = [
  ["active", "Matches"],
  ["results", "Results"],
  ["football", "Football"],
] as const;
const gameKeys = Object.keys(games) as Game[];

export default function Matches() {
  const [tab, setTab] = useState<(typeof tabs)[number][0]>("active");
  const [game, setGame] = useState<Game>();
  const [tier, setTier] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const { colors } = useTheme();
  const football = useFootballFeed(tab === "football");
  const { page, busy, error, load } = useMatchFeed(
    tab === "football" ? null : tab,
    game,
    tier,
  );
  const items = page?.items;
  const groups =
    tab === "active"
      ? [...sections, ["other", "Other matches"]].map(([status, title]) => ({
          title,
          rows: items?.filter((m) =>
            status === "other"
              ? !sections.some(([key]) => key === m.status)
              : m.status === status,
          ),
        }))
      : [{ title: "", rows: items }];
  return (
    <SafeAreaView edges={["left", "right"]} style={{ flex: 1 }}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={
              (tab === "football" ? football.busy : busy) === "refresh"
            }
            colors={[colors.accent]}
            progressBackgroundColor={colors.surface}
            onRefresh={() =>
              tab === "football" ? football.load("refresh") : load("refresh")
            }
          />
        }
        contentContainerStyle={{
          padding: 10,
          width: "100%",
          maxWidth: 720,
          alignSelf: "center",
        }}
      >
        <Panel>
          <View className="flex-row items-stretch border-b border-border">
            {tabs.map(([key, label]) => (
              <Pressable
                key={key}
                accessibilityRole="tab"
                accessibilityState={{ selected: key === tab }}
                onPress={() => setTab(key)}
                className={
                  key === tab
                    ? "min-h-[48px] flex-1 items-center justify-center border-b-2 border-accent"
                    : "min-h-[48px] flex-1 items-center justify-center"
                }
              >
                <Text
                  className={
                    key === tab
                      ? "text-body font-bold text-link"
                      : "text-body font-semibold text-muted-text"
                  }
                >
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          {tab === "football" ? (
            <FootballFeed feed={football} />
          ) : (
            <>
              <View className="px-3 py-1">
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded }}
                  accessibilityLabel="Game and minimum tier filters"
                  onPress={() => setExpanded(!expanded)}
                  className="flex-row items-center min-h-[48px] gap-2"
                >
                  <Text className="text-body text-text font-semibold flex-1">
                    {game ? games[game] : "All games"}
                  </Text>
                  <Text className="text-meta text-muted-text">
                    {tier
                      ? "Tier " + tiers[tier - 1] + (tier < 5 ? " +" : "")
                      : "All tiers"}
                  </Text>
                  <Text className="text-link text-meta font-semibold">
                    {expanded ? "Close ▴" : "Filters ▾"}
                  </Text>
                </Pressable>
                {expanded && (
                  <View className="gap-2 pb-2">
                    <View className="flex-row flex-wrap gap-1">
                      {[undefined, ...gameKeys].map((key) => (
                        <Pressable
                          key={key ?? "all"}
                          accessibilityRole="button"
                          accessibilityState={{ selected: key === game }}
                          onPress={() => setGame(key)}
                          className={
                            key === game
                              ? "min-h-[48px] justify-center rounded-panel px-2 bg-accent"
                              : "min-h-[48px] justify-center rounded-panel px-2 bg-background"
                          }
                        >
                          <Text
                            className={
                              key === game
                                ? "text-on-accent font-semibold"
                                : "text-text"
                            }
                          >
                            {key ? games[key] : "All games"}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                    <Text className="text-meta text-muted-text">
                      Minimum tier · Tap the selected star to clear
                    </Text>
                    <View className="flex-row flex-wrap">
                      {tiers.map((letter, i) => (
                        <Pressable
                          key={letter}
                          accessibilityRole="button"
                          accessibilityState={{ selected: tier === i + 1 }}
                          accessibilityLabel={"Minimum tier " + letter}
                          onPress={() => setTier(tier === i + 1 ? 0 : i + 1)}
                          className="min-h-[48px] min-w-[48px] items-center"
                        >
                          <Text
                            className={
                              tier > i
                                ? "text-xl text-star"
                                : "text-xl text-muted-text"
                            }
                          >
                            {tier > i ? "★" : "☆"}
                          </Text>
                          <Text className="text-meta text-text">{letter}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                )}
              </View>
              {error && error !== "more" && (
                <Failure
                  message={
                    items
                      ? "Could not refresh. Showing previous matches."
                      : "Could not load matches."
                  }
                  retry={() => load("refresh")}
                />
              )}
              {!items && busy ? (
                <Loading message="Loading matches…" />
              ) : items?.length === 0 ? (
                <Empty message="No matches to show.">
                  {(tier > 0 || game || tab !== "active") && (
                    <Button
                      label="Clear filters"
                      onPress={() => {
                        setTier(0);
                        setGame(undefined);
                        setTab("active");
                      }}
                    />
                  )}
                </Empty>
              ) : null}
              {groups.map(({ title, rows }) =>
                rows?.length ? (
                  <View key={title}>
                    {!!title && (
                      <View className="flex-row bg-background border-t border-border px-3 py-2 justify-between">
                        <Text
                          accessibilityRole="header"
                          className="text-meta text-text font-bold uppercase tracking-wide"
                        >
                          {title}
                        </Text>
                        <Text className="text-meta text-muted-text">
                          {rows.length}
                        </Text>
                      </View>
                    )}
                    {rows.map((m) => (
                      <MatchRow key={m.matchId} match={m} />
                    ))}
                  </View>
                ) : null,
              )}
              {error === "more" ? (
                <Failure
                  message="Could not load more matches."
                  retry={() => load("more")}
                />
              ) : busy === "more" ? (
                <Loading message="Loading more matches…" />
              ) : page?.nextOffset != null && !busy ? (
                <View className="p-3">
                  <Button label="Load more" onPress={() => load("more")} />
                </View>
              ) : null}
            </>
          )}
        </Panel>
        <Text className="text-meta text-muted-text py-3 text-center">
          Times shown in your local time zone
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
