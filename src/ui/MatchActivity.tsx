import { useEffect, useRef, useState, type PropsWithChildren } from "react";
import { router } from "expo-router";
import {
  Alert,
  Keyboard,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useAuth } from "@/AuthProvider";
import {
  activityError,
  canSubmitActivity,
  type ActivityCommand,
} from "@/data/activity";
import { ApiError } from "@/data/http";
import type { MatchDetail } from "@/data/matches";
import { activity } from "@/data/mobileMatches";
import { Button, Loading, Panel } from "./common";
import { Logo } from "./Logo";

type Submit = (command: ActivityCommand, success: string) => void;

function Section({ title, children }: PropsWithChildren<{ title: string }>) {
  return (
    <Panel>
      <View className="gap-2 p-3">
        <Text accessibilityRole="header" className="font-bold text-text">
          {title}
        </Text>
        {children}
      </View>
    </Panel>
  );
}

function Choice({
  children,
  label,
  selected,
  disabled,
  onPress,
}: PropsWithChildren<{
  label: string;
  selected: boolean;
  disabled: boolean;
  onPress: () => void;
}>) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={
        selected
          ? "min-h-[48px] flex-1 items-center justify-center rounded-panel border border-accent bg-background p-2"
          : "min-h-[48px] flex-1 items-center justify-center rounded-panel border border-control-border p-2"
      }
    >
      {children}
    </Pressable>
  );
}

function DeletePick({
  label,
  detail,
  disabled,
  onDelete,
}: {
  label: string;
  detail: string;
  disabled: boolean;
  onDelete: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={() =>
        Alert.alert(label + "?", detail, [
          { text: "Cancel", style: "cancel" },
          { text: "Delete", style: "destructive", onPress: onDelete },
        ])
      }
      className="min-h-[48px] justify-center self-start"
    >
      <Text className="text-danger font-semibold">{label}</Text>
    </Pressable>
  );
}

function Picks({
  match,
  disabled,
  submit,
}: {
  match: MatchDetail;
  disabled: boolean;
  submit: Submit;
}) {
  const {
    prediction,
    exactScore,
    teams,
    canPredict,
    exactScoreWinsRequired: wins,
  } = match;
  const [winner, setWinner] = useState<number>();
  const [score, setScore] = useState<{ side: 0 | 1; loss: number }>();
  const selectedTeam = teams.find(
    (team) => team?.id === (winner ?? prediction?.teamId),
  );
  const scoreWinnerSecond =
    exactScore && exactScore.secondScore > exactScore.firstScore;
  const savedScore =
    exactScore &&
    (scoreWinnerSecond
      ? [exactScore.secondScore, exactScore.firstScore]
      : [exactScore.firstScore, exactScore.secondScore]
    ).join(":");
  const canEdit = canPredict && teams[0] !== null && teams[1] !== null;
  function saveScore() {
    if (!score || !wins) return;
    const team = teams[score.side],
      opponent = teams[1 - score.side];
    if (team && opponent)
      submit(
        {
          kind: "score",
          teamId: team.id,
          opponentTeamId: opponent.id,
          winsRequired: wins,
          losingScore: score.loss,
        },
        "Exact score and winner saved.",
      );
  }
  return (
    <Section title="Series prediction">
      {prediction && (
        <Text className="text-body text-text">
          Your pick · {prediction.teamName}
        </Text>
      )}
      {exactScore && (
        <Text className="text-body text-text">
          Exact score · {prediction?.teamName ? prediction.teamName + " " : ""}
          {savedScore} · <Text className="capitalize">{exactScore.result}</Text>
        </Text>
      )}
      {!canEdit ? (
        <Text className="text-meta text-muted-text">
          Predictions are closed for this match.
        </Text>
      ) : (
        <>
          <Text className="text-meta font-semibold text-muted-text">
            Series winner
          </Text>
          <View className="flex-row gap-2">
            {teams.map(
              (team) =>
                team && (
                  <Choice
                    key={team.id}
                    label={team.name}
                    selected={selectedTeam?.id === team.id}
                    disabled={disabled}
                    onPress={() => setWinner(team.id)}
                  >
                    <Logo name={team.name} url={team.imageUrl} />
                    <Text className="text-body text-text text-center">
                      {team.name}
                    </Text>
                  </Choice>
                ),
            )}
          </View>
          {selectedTeam && winner !== undefined && !disabled && (
            <Button
              label={prediction ? "Update winner" : "Save winner"}
              onPress={() =>
                submit(
                  { kind: "winner", teamId: selectedTeam.id },
                  "Winner saved.",
                )
              }
            />
          )}
          {prediction && (
            <DeletePick
              label="Delete winner"
              detail="The saved exact score will also be removed."
              disabled={disabled}
              onDelete={() =>
                submit({ kind: "deleteWinner" }, "Winner prediction removed.")
              }
            />
          )}
          {(wins === 2 || wins === 3) && (
            <>
              <Text className="text-meta font-semibold text-muted-text">
                Exact series score
              </Text>
              <View className="flex-row gap-2">
                {teams.map((team, index) => (
                  <Text
                    key={index}
                    className="flex-1 text-text text-center font-semibold"
                  >
                    {team?.name}
                  </Text>
                ))}
              </View>
              {Array.from({ length: wins }, (_, loss) => (
                <View key={loss} className="flex-row gap-2">
                  {([0, 1] as const).map((side) => {
                    const first = side === 0 ? wins : loss,
                      second = side === 1 ? wins : loss;
                    const selected = score
                      ? score.side === side && score.loss === loss
                      : exactScore?.firstScore === first &&
                        exactScore?.secondScore === second &&
                        exactScore?.firstTeamId === teams[0]?.id &&
                        exactScore?.secondTeamId === teams[1]?.id;
                    return (
                      <Choice
                        key={side}
                        label={
                          teams[side]?.name +
                          " wins, " +
                          first +
                          " to " +
                          second +
                          " in match order"
                        }
                        disabled={disabled}
                        selected={selected}
                        onPress={() => setScore({ side, loss })}
                      >
                        <Text className="text-body font-semibold text-text">
                          {first}:{second}
                        </Text>
                      </Choice>
                    );
                  })}
                </View>
              ))}
              {score && !disabled && (
                <Button
                  label={exactScore ? "Update exact score" : "Save exact score"}
                  onPress={saveScore}
                />
              )}
              {exactScore && (
                <DeletePick
                  label="Delete exact score"
                  detail="Your winner pick will stay saved."
                  disabled={disabled}
                  onDelete={() =>
                    submit({ kind: "deleteScore" }, "Exact score removed.")
                  }
                />
              )}
            </>
          )}
        </>
      )}
    </Section>
  );
}

function Thought({
  kind,
  title,
  saved,
  open,
  disabled,
  submit,
}: {
  kind: "note" | "reflection";
  title: string;
  saved: MatchDetail["note"];
  open: boolean;
  disabled: boolean;
  submit: Submit;
}) {
  const [body, setBody] = useState("");
  const normalized = body.replace(/\r\n?/g, "\n").trim();
  if (!saved && !open && kind === "reflection") return null;
  return (
    <Section title={title}>
      {saved ? (
        <>
          <Text className="text-body text-text">{saved.body}</Text>
          <Text className="text-meta text-muted-text">
            {new Date(saved.createdAtUtc).toLocaleString()}
          </Text>
        </>
      ) : open ? (
        <>
          <Text className="text-meta text-muted-text">
            Your original text is kept after saving.
          </Text>
          <TextInput
            accessibilityLabel={title}
            className="min-h-[96px] border border-control-border rounded-panel p-2 text-text text-body"
            multiline
            textAlignVertical="top"
            maxLength={2000}
            editable={!disabled}
            value={body}
            onChangeText={setBody}
          />
          <Text className="text-meta text-muted-text">
            {normalized.length}/2000
          </Text>
          {normalized.includes("\0") ? (
            <Text accessibilityRole="alert" className="text-danger">
              Remove invalid control characters.
            </Text>
          ) : normalized && !disabled ? (
            <Button
              label={kind === "note" ? "Save note" : "Save reflection"}
              onPress={() =>
                submit(
                  { kind, body: normalized },
                  kind === "note" ? "Note saved." : "Reflection saved.",
                )
              }
            />
          ) : null}
        </>
      ) : (
        <Text className="text-meta text-muted-text">
          Pre-match notes are closed.
        </Text>
      )}
    </Section>
  );
}

export function MatchActivity({
  match,
  loading,
  reload,
}: {
  match: MatchDetail;
  loading: boolean;
  reload: () => void;
}) {
  const { state, signOut } = useAuth();
  const [notice, setNotice] = useState<{ text: string; error?: boolean }>();
  const [saving, setSaving] = useState(false);
  const [awaiting, setAwaiting] = useState<MatchDetail>();
  const request = useRef<AbortController | null>(null);
  const latest = useRef({ match, loading, awaiting });
  latest.current = { match, loading, awaiting };
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);
  async function submit(command: ActivityCommand, success: string) {
    const current = latest.current;
    if (
      !mounted.current ||
      !canSubmitActivity(current.match, command) ||
      request.current ||
      current.loading ||
      current.awaiting === current.match ||
      state.status !== "member"
    )
      return;
    const controller = new AbortController();
    request.current = controller;
    setSaving(true);
    setNotice(undefined);
    try {
      await activity.write(match.matchId, command, controller.signal);
      if (!controller.signal.aborted) {
        if (command.kind === "note" || command.kind === "reflection")
          Keyboard.dismiss();
        setNotice({ text: success });
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      setNotice({ text: activityError(error), error: true });
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 403)
      ) {
        await signOut();
        return;
      }
    } finally {
      if (!controller.signal.aborted) {
        setSaving(false);
        setAwaiting(latest.current.match);
        reload();
      }
      request.current = null;
    }
  }
  if (state.status !== "member") {
    if (state.status === "checking") return null;
    return (
      <Section title="Predictions and notes">
        <Button
          label="Sign in"
          onPress={() =>
            router.push({
              pathname: "/sign-in",
              params: { matchId: String(match.matchId) },
            })
          }
        />
      </Section>
    );
  }
  const disabled = loading || saving || awaiting === match;
  const picksKey = JSON.stringify([
    match.teams.map((team) => team?.id),
    match.exactScoreWinsRequired,
    match.prediction,
    match.exactScore,
  ]);
  return (
    <>
      {notice && (
        <Text
          accessibilityRole={notice.error ? "alert" : undefined}
          accessibilityLiveRegion="polite"
          className={
            notice.error ? "text-danger text-body" : "text-success text-body"
          }
        >
          {notice.text}
        </Text>
      )}
      {saving && <Loading message="Saving…" />}
      <Picks key={picksKey} match={match} disabled={disabled} submit={submit} />
      <Thought
        kind="note"
        title="Pre-match thoughts"
        saved={match.note}
        open={match.canWriteNote}
        disabled={disabled}
        submit={submit}
      />
      <Thought
        kind="reflection"
        title="Post-match reflection"
        saved={match.reflection}
        open={match.canWriteReflection}
        disabled={disabled}
        submit={submit}
      />
    </>
  );
}
