import { Pressable, View, Text } from "react-native";
import { router } from "expo-router";
import { tiers } from "../data/models";
import type { EsportsMatch } from "../data/matches";
import { Logo } from "./Logo";
import { Badge } from "./common";

const clock = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
});
const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
});
function Team({
  team,
  score,
}: {
  team: EsportsMatch["teams"][number];
  score: number | null | undefined;
}) {
  return (
    <View className="flex-row items-center gap-2">
      <Logo name={team?.name} url={team?.imageUrl} />
      <Text className="flex-1 text-body font-bold text-text">
        {team?.name ?? "TBD"}
      </Text>
      {score != null && (
        <Text className="font-bold text-text text-base tabular-nums">
          {score}
        </Text>
      )}
    </View>
  );
}
export function MatchRow({ match: m }: { match: EsportsMatch }) {
  const start = m.startsAtUtc ? new Date(m.startsAtUtc) : null;
  const tier = m.competition?.tier;
  const starCount = tiers.findIndex((value) => value === tier) + 1;
  const live = m.status === "running";
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityHint="Open match details"
      onPress={() =>
        router.push({
          pathname: "/matches/[id]",
          params: { id: String(m.matchId) },
        })
      }
      className="flex-row items-stretch border-t border-border p-3 active:bg-background"
    >
      <View className="flex-1 min-w-0 overflow-hidden pr-3 gap-1">
        {m.teams.map((team, i) => (
          <Team
            key={i}
            team={team}
            score={i === 0 ? m.scores?.first : m.scores?.second}
          />
        ))}

        <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1">
          <Text className="text-meta font-semibold text-muted-text">
            {m.gameName}
          </Text>
          {m.format?.label && <Badge>{m.format.label}</Badge>}
          {m.forfeit && <Badge>Forfeit</Badge>}
          {m.provider === "mock" && <Badge>Mock fixture</Badge>}
        </View>
        <Text
          numberOfLines={2}
          ellipsizeMode="tail"
          className="text-meta text-muted-text"
        >
          {m.competition?.displayName ?? "Competition unavailable"}
        </Text>
        {m.prediction && (
          <Text className="text-meta text-link font-semibold">
            Your pick · {m.prediction.teamName}
            {m.exactScore
              ? " · " + m.exactScore.firstScore + ":" + m.exactScore.secondScore
              : ""}
          </Text>
        )}
      </View>
      <View className="items-end justify-center min-w-[80px] max-w-[40%] border-l border-border pl-2">
        {live ? (
          <Text className="text-link text-meta font-bold">• LIVE</Text>
        ) : (
          m.status !== "scheduled" && (
            <Text className="text-meta font-semibold text-muted-text capitalize">
              {m.status}
            </Text>
          )
        )}
        {start ? (
          <>
            <Text className="text-text text-body tabular-nums font-semibold">
              {clock.format(start)}
            </Text>
            <Text className="text-meta text-muted-text">
              {date.format(start)}
            </Text>
          </>
        ) : (
          <Text className="text-meta text-muted-text">Time TBD</Text>
        )}

        {starCount > 0 && (
          <Text
            accessibilityLabel={"Tier " + tier}
            className="text-meta text-star text-right"
          >
            {"★".repeat(starCount)}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
