import {
  check,
  flag,
  integer,
  optional,
  record,
  rows,
  text,
  time,
} from "./decode";
import { createClient } from "./http";
import { decodeSelection } from "./markets";

export type FootballTab = "active" | "completed";
export type FootballPage = ReturnType<typeof decodePage>;
export type FootballSummary = ReturnType<typeof summary>;
export type FootballDetail = ReturnType<typeof detail>;

function competition(value: unknown) {
  const row = record(value);
  return { id: integer(row.id), name: text(row.name) };
}
function crest(value: unknown) {
  const url = text(value);
  const parsed = new URL(url);
  check(parsed.protocol === "https:" && !parsed.username && !parsed.password);
  return url;
}
function team(value: unknown) {
  const row = record(value);
  return {
    ...competition(row),
    imageUrl: optional(row.imageUrl, crest),
    fallback: text(row.fallback),
  };
}
function score(value: unknown) {
  const row = record(value);
  return { first: integer(row.first), second: integer(row.second) };
}
function period(value: unknown) {
  const row = record(value);
  return { home: integer(row.home), away: integer(row.away) };
}
function summary(value: unknown) {
  const row = record(value);
  check(row.source === "football" && row.gameKey === "football");
  const teams = rows(row.teams, (value) => optional(value, team));
  check(teams.length === 2);
  return {
    source: "football" as const,
    matchId: integer(row.matchId),
    status: text(row.status),
    statusLabel: text(row.statusLabel),
    scheduledAtUtc: time(row.scheduledAtUtc),
    teams: [teams[0], teams[1]] as const,
    competition: competition(row.competition),
    stage: text(row.stage),
    scores: optional(row.scores, score),
    predictions: rows(row.predictions, decodeSelection),
  };
}
function detail(value: unknown) {
  const row = record(value);
  const periods = record(row.footballScore);
  return {
    ...summary(row),
    duration: optional(row.duration, text),
    footballScore: {
      regular: optional(periods.regular, period),
      full: optional(periods.full, period),
      extraTime: optional(periods.extraTime, period),
      penalties: optional(periods.penalties, period),
    },
    predictionDeadlineUtc: optional(row.predictionDeadlineUtc, time),
    participantsChanged: flag(row.participantsChanged),
  };
}
function decodePage(value: unknown) {
  const row = record(value);
  return {
    items: rows(row.items, summary),
    nextCursor: optional(row.nextCursor, text),
    competitions: rows(row.competitions, competition),
  };
}

export function mergeFootballPage(
  previous: FootballSummary[],
  page: FootballPage,
): FootballPage {
  const rows = new Map(previous.map((match) => [match.matchId, match]));
  for (const match of page.items) rows.set(match.matchId, match);
  return { ...page, items: [...rows.values()] };
}

export function createFootball(
  origin: string,
  fetcher: typeof fetch,
  token: () => string | null,
) {
  const client = createClient(origin, token, fetcher);
  return {
    list(
      query: { tab: FootballTab; competitionId?: number; cursor?: string },
      signal?: AbortSignal,
    ) {
      const params = new URLSearchParams({
        source: "football",
        tab: query.tab,
      });
      if (query.competitionId !== undefined)
        params.set("competitionId", String(query.competitionId));
      if (query.cursor !== undefined) params.set("cursor", query.cursor);
      return client.request("/api/mobile/matches?" + params, decodePage, {
        member: "optional",
        signal,
      });
    },
    detail(matchId: number, signal?: AbortSignal) {
      check(Number.isSafeInteger(matchId) && matchId > 0);
      return client.request(
        `/api/mobile/matches/football/${matchId}`,
        (value) => {
          const match = detail(value);
          check(match.matchId === matchId);
          return match;
        },
        { member: "optional", signal },
      );
    },
  };
}
