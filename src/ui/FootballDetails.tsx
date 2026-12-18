import { Text, View } from "react-native";
import type { FootballDetail } from "../data/football";
import { Logo } from "./Logo";
import { MarketPredictions } from "./MarketPredictions";
import { Panel } from "./common";

const date = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function FootballDetails({
  match,
  revision,
}: {
  match: FootballDetail;
  revision: number;
}) {
  const { scores, footballScore, duration } = match;
  const showPeriods =
    duration === "extraTime" || duration === "penaltyShootout";
  return (
    <>
      <Panel>
        <View className="flex-row items-start gap-1 px-2 py-4">
          {match.teams.map((team, index) => (
            <View key={index} className="flex-1 items-center gap-1">
              <Logo
                size={46}
                name={team?.name}
                url={team?.imageUrl}
                fallback={team?.fallback}
              />
              <Text className="text-body text-center font-bold text-text">
                {team?.name ?? (index === 0 ? "Home TBD" : "Away TBD")}
              </Text>
            </View>
          ))}
        </View>
        <View className="items-center gap-1 px-3 pb-3">
          {scores && (
            <Text
              className="font-bold text-2xl tabular-nums text-text"
              accessibilityLabel={`Final score ${scores.first} to ${scores.second}`}
            >
              {scores.first} : {scores.second}
            </Text>
          )}
          <Text className="text-meta font-semibold text-muted-text">
            {match.status === "finished" && !scores
              ? "Final score pending"
              : match.statusLabel}
          </Text>
          {showPeriods && (
            <Text className="text-meta text-muted-text">
              {duration === "penaltyShootout"
                ? "After penalties"
                : "After extra time"}
            </Text>
          )}
          {showPeriods && footballScore.regular && (
            <Text className="text-meta text-muted-text">
              90 minutes · {footballScore.regular.home} :{" "}
              {footballScore.regular.away}
            </Text>
          )}
          {footballScore.penalties && (
            <Text className="text-meta text-text">
              Penalties · {footballScore.penalties.home} :{" "}
              {footballScore.penalties.away}
            </Text>
          )}
        </View>
        <View className="border-t border-border gap-1 p-3">
          <Text className="text-body font-bold text-text">
            {match.competition.name}
          </Text>
          {match.stage !== "" && (
            <Text className="text-meta capitalize text-muted-text">
              {match.stage.replaceAll("_", " ").toLowerCase()}
            </Text>
          )}
          <Text className="text-meta text-muted-text">
            {match.status === "scheduled"
              ? "Kickoff time pending"
              : `Kickoff · ${date.format(new Date(match.scheduledAtUtc))}`}
          </Text>
          <Text className="text-meta text-muted-text">
            Football-Data.org · Local time
          </Text>
        </View>
      </Panel>
      <MarketPredictions
        source="football"
        matchId={match.matchId}
        teams={match.teams}
        revision={revision}
      />
    </>
  );
}
