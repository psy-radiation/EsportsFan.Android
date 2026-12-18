import { useEffect, useState } from "react";
import {
  ScrollView,
  RefreshControl,
  KeyboardAvoidingView,
  Text,
  View,
} from "react-native";
import { useLocalSearchParams } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import { ApiError } from "@/data/http";
import type { MatchDetail } from "@/data/matches";
import type { FootballDetail } from "@/data/football";
import type { MatchKey } from "@/data/models";
import { matches, football } from "@/data/mobileMatches";
import { useAuth } from "@/AuthProvider";
import { MatchActivity } from "@/ui/MatchActivity";
import { FootballDetails } from "@/ui/FootballDetails";
import { MarketPredictions } from "@/ui/MarketPredictions";
import { useTheme } from "@/theme";
import { Logo } from "@/ui/Logo";
import { Panel, Loading, Failure, Badge } from "@/ui/common";

const local = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});
function stamp(value: string) {
  return local.format(new Date(value));
}
type Props = { match: MatchDetail };

function Scoreboard({ match }: Props) {
  const {
    competition,
    scores,
    format,
    scheduledAtUtc,
    originalScheduledAtUtc,
    beganAtUtc,
    endedAtUtc,
  } = match;
  function side(index: 0 | 1) {
    const team = match.teams[index];
    const won = team && team.id === match.winnerTeamId;
    return (
      <View
        className={
          won
            ? "flex-1 items-center gap-1 p-1 rounded bg-prediction-correct-bg"
            : "flex-1 items-center gap-1 p-1"
        }
      >
        <Logo size={46} name={team?.name} url={team?.imageUrl} />
        <Text className="text-body text-center font-bold text-text">
          {team?.name ?? "TBD"}
        </Text>
        {won && (
          <Text className="text-success text-meta font-bold">Winner</Text>
        )}
      </View>
    );
  }
  return (
    <Panel>
      <View className="flex-row items-center px-2 py-4">
        {side(0)}
        <View className="items-center gap-1 px-1 max-w-[36%]">
          {format?.label ? <Badge>{format.label}</Badge> : null}
          <Text className="text-text font-bold text-2xl tabular-nums">
            {scores
              ? scores.first + " : " + scores.second
              : match.status === "scheduled"
                ? "VS"
                : "—"}
          </Text>
          <Text
            className={
              match.status === "running"
                ? "text-link font-bold"
                : "text-meta text-muted-text capitalize"
            }
          >
            {match.status === "running" ? "LIVE" : match.status}
          </Text>
          {match.forfeit && <Badge>Forfeit</Badge>}
        </View>
        {side(1)}
      </View>
      <View className="border-t border-border gap-1 p-3">
        <View className="flex-row gap-2 items-center">
          {competition && (
            <Logo
              name={competition.name}
              url={competition.imageUrl}
              size={32}
            />
          )}
          <View className="flex-1">
            <Text className="text-text font-bold text-body">
              {competition?.displayName ?? "Competition unavailable"}
            </Text>
            <Text className="text-meta text-muted-text">
              {[
                match.gameName,
                competition?.tier && "Tier " + competition.tier,
                match.provider === "pandascore" ? "PandaScore" : match.provider,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>
        </View>
        <Text className="text-meta text-muted-text">
          Scheduled · {scheduledAtUtc ? stamp(scheduledAtUtc) : "Time TBD"}
        </Text>
        {originalScheduledAtUtc &&
          originalScheduledAtUtc !== scheduledAtUtc && (
            <Text className="text-meta text-muted-text">
              Originally · {stamp(originalScheduledAtUtc)}
            </Text>
          )}
        {beganAtUtc && (
          <Text className="text-meta text-muted-text">
            Started · {stamp(beganAtUtc)}
          </Text>
        )}
        {endedAtUtc && (
          <Text className="text-meta text-muted-text">
            Ended · {stamp(endedAtUtc)}
          </Text>
        )}
      </View>
    </Panel>
  );
}

function VerifiedMap({
  map,
  teams,
}: {
  map: MatchDetail["verifiedMaps"][number];
  teams: MatchDetail["teams"];
}) {
  const seconds = map.durationSeconds;
  return (
    <View className="border-t border-border p-3 gap-2">
      <Text className="text-body font-bold text-text">
        Map {map.position} · {Math.floor(seconds / 60)}:
        {String(seconds % 60).padStart(2, "0")}
      </Text>
      <Text className="text-meta text-muted-text">
        {stamp(map.startedAtUtc)} · OpenDota #{map.openDotaMatchId}
      </Text>
      {teams.map((team, i) => {
        const radiant = i === 0 ? map.firstTeamRadiant : !map.firstTeamRadiant;
        const kills = radiant ? map.radiantKills : map.direKills;
        const picks = map.picks.filter((p) => p.radiant === radiant);
        return (
          <View key={i} className="gap-1">
            <Text className="text-body font-semibold text-text">
              {team?.name ?? "TBD"} · {radiant ? "Radiant" : "Dire"}
              {radiant === map.radiantWon ? " · Winner" : ""}
            </Text>
            <Text className="text-meta text-muted-text">
              {kills === null ? "Kills unavailable" : kills + " kills"}
            </Text>
            {picks.length ? (
              picks.map((pick, index) => (
                <View key={index} className="flex-row items-center gap-2">
                  <Logo name={pick.name} url={pick.imageUrl} />
                  <Text className="text-body text-text flex-1">
                    {pick.name} · {pick.nickname ?? "Unknown"}
                  </Text>
                </View>
              ))
            ) : (
              <Text className="text-meta text-muted-text">
                Hero picks unavailable
              </Text>
            )}
          </View>
        );
      })}
    </View>
  );
}

function Details({
  match,
  loading,
  reload,
  revision,
}: Props & { loading: boolean; reload: () => void; revision: number }) {
  const name = (id: number) =>
    match.teams.find((t) => t?.id === id)?.name ?? "Team unavailable";
  return (
    <>
      <Scoreboard match={match} />
      <MatchActivity match={match} loading={loading} reload={reload} />
      <MarketPredictions
        source="esports"
        matchId={match.matchId}
        teams={match.teams}
        revision={revision}
      />
      <Text className="text-meta text-muted-text">
        Times shown in your local time zone
      </Text>
      {match.maps.length > 0 && (
        <Panel>
          <Text accessibilityRole="header" className="text-text font-bold p-3">
            Maps
          </Text>
          {match.maps.map((map) => (
            <View
              key={map.mapId}
              className="border-t border-border px-3 py-2 flex-row gap-3"
            >
              <Text className="text-body text-muted-text">
                Map {map.position}
              </Text>
              <Text className="text-body text-text font-semibold flex-1 text-right">
                {map.voided
                  ? "Void"
                  : map.winnerTeamId === null
                    ? "Result pending"
                    : "Winner · " + name(map.winnerTeamId)}
              </Text>
            </View>
          ))}
        </Panel>
      )}
      {match.rosters.length > 0 && (
        <Panel>
          <Text accessibilityRole="header" className="text-text font-bold p-3">
            Team rosters
          </Text>
          {match.rosters.map((roster) => (
            <View
              key={roster.teamId}
              className="border-t border-border p-3 gap-2"
            >
              <Text className="text-body text-text font-semibold">
                {name(roster.teamId)}
              </Text>
              <Text className="text-meta text-muted-text">
                {!roster.players.length
                  ? "Roster unavailable"
                  : roster.forTournament
                    ? "Tournament roster"
                    : "Current roster"}
              </Text>
              {roster.players.map((player, i) => (
                <View key={i} className="flex-row gap-2 items-center">
                  <Logo name={player.nickname} url={player.imageUrl} />
                  <Text className="text-body text-text flex-1">
                    {player.nickname}
                  </Text>
                  <Text className="text-meta text-muted-text shrink">
                    {[player.role, player.nationality]
                      .filter(Boolean)
                      .join(" · ")}
                  </Text>
                </View>
              ))}
            </View>
          ))}
        </Panel>
      )}
      {match.verifiedMapsStatus !== "notApplicable" && (
        <Panel>
          <Text accessibilityRole="header" className="text-text font-bold p-3">
            Verified maps · OpenDota
          </Text>
          {match.verifiedMapsStatus === "available" &&
          match.verifiedMaps.length ? (
            match.verifiedMaps.map((map) => (
              <VerifiedMap
                key={map.openDotaMatchId}
                map={map}
                teams={match.teams}
              />
            ))
          ) : (
            <Text className="text-body text-muted-text px-3 pb-3">
              {match.verifiedMapsStatus === "pending"
                ? "Waiting for verified details."
                : "Verified details unavailable."}
            </Text>
          )}
        </Panel>
      )}
    </>
  );
}

function MatchScreen({
  id,
  source,
}: {
  id: string;
  source: MatchKey["source"];
}) {
  const [match, setMatch] = useState<MatchDetail | FootballDetail>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const { colors } = useTheme();
  const reload = () => setAttempt((n) => n + 1);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    const repository = source === "football" ? football : matches;
    repository
      .detail(/^\d+$/.test(id) ? Number(id) : NaN, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setMatch(data);
      })
      .catch((reason) => {
        if (controller.signal.aborted) return;
        if (reason instanceof ApiError && reason.status === 404) {
          setMatch(undefined);
          setError("This match is unavailable.");
        } else setError("Could not load match details.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, source, attempt]);
  return (
    <SafeAreaView edges={["left", "right", "bottom"]} style={{ flex: 1 }}>
      <KeyboardAvoidingView behavior="height" style={{ flex: 1 }}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={loading && !!match}
              onRefresh={reload}
              colors={[colors.accent]}
              progressBackgroundColor={colors.surface}
            />
          }
          contentContainerStyle={{
            padding: 10,
            gap: 10,
            width: "100%",
            maxWidth: 720,
            alignSelf: "center",
          }}
        >
          {error ? (
            <Panel>
              <Failure message={error} retry={reload} />
            </Panel>
          ) : null}
          {match ? (
            match.source === "football" ? (
              <FootballDetails match={match} revision={attempt} />
            ) : (
              <Details
                match={match}
                loading={loading || !!error}
                reload={reload}
                revision={attempt}
              />
            )
          ) : loading ? (
            <Loading message="Loading match…" />
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
export default function MatchRoute() {
  const { id, source } = useLocalSearchParams<{
    id: string;
    source?: string;
  }>();
  const { state } = useAuth();
  return (
    <MatchScreen
      key={[
        source,
        id,
        state.status === "member" ? state.session.user.id : "guest",
      ].join("/")}
      id={id}
      source={source === "football" ? "football" : "esports"}
    />
  );
}
