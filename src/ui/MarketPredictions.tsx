import { router } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useAuth } from "../AuthProvider";
import { ApiError } from "../data/http";
import { markets } from "../data/mobileMatches";
import {
  marketError,
  marketKeyForRow,
  optionKey,
  type Market,
  type MarketOption,
} from "../data/markets";
import type { MatchKey } from "../data/models";
import { Button, Failure, Loading, Panel } from "./common";

type Team = { id: number; name: string } | null;
type Teams = readonly [Team, Team];
const labels: Record<Market["market"], string> = {
  matchResult: "Match result (1X2)",
  totalGoals: "Total goals 2.5",
  bothTeamsToScore: "Both teams to score",
  toQualify: "Team to qualify",
  mapWinner: "Map winner",
  mapTotal: "Total maps",
};
const outcomes = {
  pending: "Pending",
  correct: "Correct",
  incorrect: "Incorrect",
  void: "Void",
  unavailable: "Result unavailable",
};
const reasons: Record<string, string> = {
  feedStale: "Waiting for fresh match data.",
  deadlinePassed: "The prediction deadline has passed.",
  participantsChanged: "The fixture participants changed.",
  matchPostponed: "Editing is paused while the fixture is postponed.",
  unconfirmedTeams: "The teams are still to be confirmed.",
  qualificationUnavailable: "Qualification predictions are unavailable.",
  formatUnavailable: "This match format is unavailable for predictions.",
  mapVoided: "This map was voided.",
  marketLocked: "Predictions are closed.",
  matchLocked: "Predictions are closed.",
};

function optionLabel(option: MarketOption, teams: Teams) {
  if ("teamId" in option)
    return (
      option.teamName ??
      teams.find((team) => team?.id === option.teamId)?.name ??
      "Team unavailable"
    );
  if ("lineTwice" in option)
    return (option.side === "over" ? "Over " : "Under ") + option.lineTwice / 2;
  switch (option.choice) {
    case "home":
      return teams[0]?.name ?? "Home";
    case "away":
      return teams[1]?.name ?? "Away";
    case "draw":
      return "Draw";
    case "over":
      return "Over 2.5";
    case "under":
      return "Under 2.5";
    case "yes":
      return "Yes";
    case "no":
      return "No";
  }
}

function MarketRow({
  market,
  teams,
  disabled,
  submit,
}: {
  market: Market;
  teams: Teams;
  disabled: boolean;
  submit: (option: MarketOption) => void;
}) {
  const saved = market.selection;
  const currentKey =
    saved && market.selectionApplies ? optionKey(saved.selection) : null;
  const [draft, setDraft] = useState<string>();
  const selected = market.options.find((value) => optionKey(value) === draft);
  const outcome = saved?.outcome;
  return (
    <View className="border-t border-border gap-2 p-3">
      <Text
        accessibilityRole="header"
        className="text-body font-bold text-text"
      >
        {market.market === "mapWinner"
          ? `Map ${market.position} winner`
          : labels[market.market]}
      </Text>
      {saved && (
        <Text className="text-body text-text">
          {market.selectionApplies ? "Your pick" : "Previous pick"} ·{" "}
          {optionLabel(saved.selection, teams)} ·{" "}
          <Text
            className={
              outcome === "correct"
                ? "text-success font-semibold"
                : outcome === "incorrect"
                  ? "text-danger font-semibold"
                  : "text-muted-text"
            }
          >
            {outcomes[saved.outcome]}
          </Text>
        </Text>
      )}
      {market.canSubmit && market.options.length > 0 ? (
        <>
          {market.deadlineUtc && (
            <Text className="text-meta text-muted-text">
              Closes {new Date(market.deadlineUtc).toLocaleString()}
            </Text>
          )}
          <View
            accessibilityRole="radiogroup"
            className="flex-row flex-wrap gap-2"
          >
            {market.options.map((value) => {
              const key = optionKey(value);
              const checked = (draft ?? currentKey) === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="radio"
                  accessibilityState={{ checked, disabled }}
                  disabled={disabled}
                  onPress={() => setDraft(key)}
                  className={
                    checked
                      ? "min-h-[48px] flex-grow basis-[29%] items-center justify-center rounded-panel border border-accent bg-background p-2"
                      : "min-h-[48px] flex-grow basis-[29%] items-center justify-center rounded-panel border border-control-border p-2"
                  }
                >
                  <Text className="text-body text-text text-center">
                    {optionLabel(value, teams)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {selected && draft !== currentKey && !disabled && (
            <Button
              label={
                saved && market.selectionApplies ? "Update pick" : "Save pick"
              }
              onPress={() => submit(selected)}
            />
          )}
        </>
      ) : (
        <Text className="text-meta text-muted-text">
          {market.state === "settled"
            ? "Settled"
            : market.state === "void"
              ? "Void"
              : ((market.reason ? reasons[market.reason] : undefined) ??
                "Predictions are unavailable.")}
        </Text>
      )}
    </View>
  );
}

export function MarketPredictions({
  source,
  matchId,
  teams,
  revision,
}: MatchKey & {
  teams: Teams;
  revision: number;
}) {
  const { state, signOut } = useAuth();
  const signOutRef = useRef(signOut);
  signOutRef.current = signOut;
  const member = state.status === "member";
  const [rows, setRows] = useState<Market[]>();
  const [loading, setLoading] = useState(member);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const reading = useRef<AbortController | null>(null);
  const writing = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    reading.current?.abort();
    const controller = new AbortController();
    reading.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const result = await markets.read({ source, matchId }, controller.signal);
      if (!controller.signal.aborted) setRows(result);
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        await signOutRef.current();
        return;
      }
      if (error instanceof ApiError && error.status === 404) setRows(undefined);
      setFailed(true);
    } finally {
      if (reading.current === controller) reading.current = null;
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [source, matchId]);

  useEffect(() => {
    if (member) void refresh();
    return () => reading.current?.abort();
  }, [member, refresh, revision]);
  useEffect(() => () => writing.current?.abort(), []);

  async function submit(market: Market, selected: MarketOption) {
    if (!member || loading || failed || writing.current || !market.canSubmit)
      return;
    const controller = new AbortController();
    writing.current = controller;
    setSaving(true);
    setNotice(undefined);
    let reloadMarkets = true;
    try {
      const saved = await markets.save(
        { source, matchId },
        market,
        selected,
        controller.signal,
      );
      if (controller.signal.aborted) return;
      setRows((old) =>
        old?.map((row) =>
          marketKeyForRow(row) === marketKeyForRow(market)
            ? { ...row, selection: saved, selectionApplies: true }
            : row,
        ),
      );
      setNotice({ text: "Prediction saved." });
    } catch (error) {
      if (controller.signal.aborted) return;
      if (error instanceof ApiError && error.status === 401) {
        reloadMarkets = false;
        await signOutRef.current();
        return;
      }
      setNotice({ text: marketError(error), error: true });
    } finally {
      if (!controller.signal.aborted) {
        if (reloadMarkets) await refresh();
        if (!controller.signal.aborted) setSaving(false);
      }
      if (writing.current === controller) writing.current = null;
    }
  }

  if (!member) {
    if (source === "esports" || state.status === "checking") return null;
    return (
      <Panel>
        <View className="gap-2 p-3">
          <Text accessibilityRole="header" className="font-bold text-text">
            Football predictions
          </Text>
          <Button
            label="Sign in to view predictions"
            onPress={() =>
              router.push({
                pathname: "/sign-in",
                params: { matchId: String(matchId), matchSource: source },
              })
            }
          />
        </View>
      </Panel>
    );
  }
  if (!rows?.length && !loading && !failed && !notice) return null;
  return (
    <Panel>
      <Text accessibilityRole="header" className="p-3 font-bold text-text">
        {source === "football" ? "Football predictions" : "Map predictions"}
      </Text>
      {notice && (
        <Text
          accessibilityLiveRegion="polite"
          accessibilityRole={notice.error ? "alert" : undefined}
          className={
            notice.error ? "px-3 pb-2 text-danger" : "px-3 pb-2 text-success"
          }
        >
          {notice.text}
        </Text>
      )}
      {saving ? (
        <Loading message="Saving and refreshing prediction…" />
      ) : loading ? (
        <Loading message="Loading prediction markets…" />
      ) : null}
      {failed && (
        <Failure
          message="Could not load prediction markets."
          retry={() => void refresh()}
        />
      )}
      {rows?.map((market) => (
        <MarketRow
          key={JSON.stringify([
            marketKeyForRow(market),
            market.selection,
            market.options,
          ])}
          market={market}
          teams={teams}
          disabled={loading || saving || failed}
          submit={(selected) => void submit(market, selected)}
        />
      ))}
    </Panel>
  );
}
