import { ApiError, createClient } from "./http";
import { check, record, integer, text, time, optional } from "./decode";

function winner(value: unknown) {
  const p = record(value);
  return {
    matchId: integer(p.matchId),
    teamId: optional(p.teamId, integer),
    teamName: text(p.teamName),
    submittedAtUtc: time(p.submittedAtUtc),
    locksAtUtc: time(p.locksAtUtc),
  };
}
function score(value: unknown) {
  const p = record(value);
  const result = text(p.result);
  check(
    result === "pending" ||
      result === "correct" ||
      result === "incorrect" ||
      result === "void",
  );
  return {
    matchId: integer(p.matchId),
    firstTeamId: integer(p.firstTeamId),
    secondTeamId: integer(p.secondTeamId),
    bestOf: integer(p.bestOf),
    firstScore: integer(p.firstScore),
    secondScore: integer(p.secondScore),
    submittedAtUtc: time(p.submittedAtUtc),
    deadlineUtc: time(p.deadlineUtc),
    result,
    settledAtUtc: optional(p.settledAtUtc, time),
  };
}
export function predictionState(value: unknown) {
  const p = record(value);
  return {
    prediction: optional(p.prediction ?? null, winner),
    exactScore: optional(p.exactScore ?? null, score),
  };
}
export function thought(value: unknown) {
  const t = record(value);
  return {
    matchId: integer(t.matchId),
    body: text(t.body),
    createdAtUtc: time(t.createdAtUtc),
  };
}
export type ActivityCommand =
  | { kind: "winner"; teamId: number }
  | {
      kind: "score";
      teamId: number;
      opponentTeamId: number;
      winsRequired: number;
      losingScore: number;
    }
  | { kind: "deleteWinner" | "deleteScore" }
  | { kind: "note" | "reflection"; body: string };

export function createActivity(
  origin: string,
  fetchRequest: typeof fetch,
  getToken: () => string | null,
) {
  const client = createClient(origin, getToken, fetchRequest);
  return {
    async write(id: number, command: ActivityCommand, signal?: AbortSignal) {
      check(Number.isInteger(id) && id > 0 && id <= 2147483647);
      const base = "/api/mobile/matches/" + id;
      const options = { member: true, signal } as const;
      switch (command.kind) {
        case "winner":
          return client.request(base + "/prediction", predictionState, {
            ...options,
            method: "PUT",
            body: { teamId: command.teamId },
          });
        case "score": {
          const { kind, ...body } = command;
          return client.request(
            base + "/prediction/exact-score",
            predictionState,
            { ...options, method: "PUT", body },
          );
        }
        case "deleteWinner":
        case "deleteScore":
          return client.request(
            base +
              "/prediction" +
              (command.kind === "deleteScore" ? "/exact-score" : ""),
            (value) => check(value === undefined),
            { ...options, method: "DELETE" },
          );
        case "note":
        case "reflection":
          return client.request(base + "/" + command.kind, thought, {
            ...options,
            method: "PUT",
            body: { body: command.body },
          });
      }
    },
  };
}
export function activityError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403)
      return "Sign in again to update your match activity.";
    if (error.status === 409 || error.status === 400 || error.status === 404) {
      const title = error.problem?.title;
      if (typeof title === "string" && title) return title;
      if (error.status === 409)
        return "Match activity changed. Review the current match before trying again.";
      if (error.status === 404) return "This match is unavailable.";
      return "Check your selection and try again.";
    }
  }
  return "The save could not be confirmed. Check the current match before trying again.";
}

export function canSubmitActivity(
  match: {
    canPredict: boolean;
    exactScoreWinsRequired: number | null;
    canWriteNote: boolean;
    canWriteReflection: boolean;
  },
  command: ActivityCommand,
) {
  switch (command.kind) {
    case "note":
      return match.canWriteNote;
    case "reflection":
      return match.canWriteReflection;
    case "score":
      return (
        match.canPredict &&
        command.winsRequired === match.exactScoreWinsRequired
      );
    default:
      return match.canPredict;
  }
}
