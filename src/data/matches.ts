import { createClient } from "./http";
import type { MatchRepository } from "./repositories";

import {
  check,
  record,
  integer,
  text,
  flag,
  time,
  optional,
  rows,
} from "./decode";
import { predictionState, thought } from "./activity";
function image(value: unknown) {
  const url = optional(value, text);
  return url?.startsWith("https://") ? url : null;
}
function team(value: unknown) {
  const t = record(value);
  return { id: integer(t.id), name: text(t.name), imageUrl: image(t.imageUrl) };
}
function summary(value: unknown) {
  const m = record(value);
  check(
    m.source === "esports" && Array.isArray(m.teams) && m.teams.length === 2,
  );
  const status = text(m.status);
  return {
    source: m.source as "esports",
    matchId: integer(m.matchId),
    gameKey: optional(m.gameKey, text),
    gameName: text(m.gameName),
    provider: text(m.provider),
    status: [
      "running",
      "scheduled",
      "postponed",
      "finished",
      "canceled",
    ].includes(status)
      ? status
      : "unknown",
    ...predictionState(m),
    forfeit: flag(m.forfeit),
    scheduledAtUtc: optional(m.scheduledAtUtc, time),
    startsAtUtc: optional(m.startsAtUtc, time),
    sourceUpdatedAtUtc: optional(m.sourceUpdatedAtUtc, time),
    teams: [optional(m.teams[0], team), optional(m.teams[1], team)] as const,
    scores: optional(m.scores, (value) => {
      const s = record(value);
      return { first: integer(s.first), second: integer(s.second) };
    }),
    format: optional(m.format, (value) => {
      const f = record(value);
      return {
        kind: optional(f.kind, text),
        numberOfGames: optional(f.numberOfGames, integer),
        bestOf: optional(f.bestOf, integer),
        label: optional(f.label, text),
      };
    }),
    competition: optional(m.competition, (value) => {
      const c = record(value);
      return {
        id: integer(c.id),
        name: text(c.name),
        displayName: text(c.displayName),
        league: optional(c.league, text),
        series: optional(c.series, text),
        tier: optional(c.tier, text),
        imageUrl: image(c.imageUrl),
      };
    }),
  };
}
function verifiedMap(value: unknown) {
  const m = record(value);
  return {
    position: integer(m.position),
    openDotaMatchId: text(m.openDotaMatchId),
    externalUrl: text(m.externalUrl),
    startedAtUtc: time(m.startedAtUtc),
    durationSeconds: integer(m.durationSeconds),
    firstTeamRadiant: flag(m.firstTeamRadiant),
    radiantWon: flag(m.radiantWon),
    radiantKills: optional(m.radiantKills, integer),
    direKills: optional(m.direKills, integer),
    picks: rows(m.picks, (value) => {
      const p = record(value);
      return {
        heroId: integer(p.heroId),
        name: text(p.name),
        radiant: flag(p.radiant),
        nickname: optional(p.nickname, text),
        imageUrl: image(p.imageUrl),
      };
    }),
  };
}
function detail(value: unknown) {
  const m = record(value);
  return {
    ...summary(m),
    note: optional(m.note ?? null, thought),
    reflection: optional(m.reflection ?? null, thought),
    predictionDeadlineUtc: optional(m.predictionDeadlineUtc ?? null, time),
    canPredict: flag(m.canPredict ?? false),
    exactScoreWinsRequired: optional(m.exactScoreWinsRequired ?? null, integer),
    canWriteNote: flag(m.canWriteNote ?? false),
    canWriteReflection: flag(m.canWriteReflection ?? false),
    originalScheduledAtUtc: optional(m.originalScheduledAtUtc, time),
    beganAtUtc: optional(m.beganAtUtc, time),
    endedAtUtc: optional(m.endedAtUtc, time),
    winnerTeamId: optional(m.winnerTeamId, integer),
    rosters: rows(m.rosters, (value) => {
      const roster = record(value);
      return {
        teamId: integer(roster.teamId),
        forTournament: flag(roster.forTournament),
        players: rows(roster.players, (value) => {
          const p = record(value);
          return {
            nickname: text(p.nickname),
            role: optional(p.role, text),
            nationality: optional(p.nationality, text),
            imageUrl: image(p.imageUrl),
          };
        }),
      };
    }),
    maps: rows(m.maps, (value) => {
      const map = record(value);
      return {
        mapId: text(map.mapId),
        position: integer(map.position),
        winnerTeamId: optional(map.winnerTeamId, integer),
        voided: flag(map.voided),
      };
    }),
    verifiedMapsStatus: text(m.verifiedMapsStatus),
    verifiedMaps: rows(m.verifiedMaps, verifiedMap),
  };
}

export type EsportsMatch = ReturnType<typeof summary>;
export type MatchDetail = ReturnType<typeof detail>;
export type MatchPage = { items: EsportsMatch[]; nextOffset: number | null };

export function mergePage(
  previous: EsportsMatch[],
  page: MatchPage,
): MatchPage {
  const matches = new Map(previous.map((match) => [match.matchId, match]));
  for (const match of page.items) matches.set(match.matchId, match);
  return { items: Array.from(matches.values()), nextOffset: page.nextOffset };
}

export function createMatches(
  origin: string,
  requestFetch: typeof fetch,
  accessToken = (): string | null => null,
): MatchRepository {
  const client = createClient(origin, accessToken, requestFetch);
  const path = "/api/mobile/matches";
  return {
    list({ tab, gameKey, minTier, offset = 0, limit = 20 }, signal) {
      const query = new URLSearchParams({
        tab,
        minTier: String(minTier),
        offset: String(offset),
        limit: String(limit),
      });
      if (gameKey) query.set("gameKey", gameKey);
      return client.request(
        path + "?" + query.toString(),
        (value) => {
          const page = record(value);
          const nextOffset = optional(page.nextOffset, integer);
          check(nextOffset === null || nextOffset > offset);
          return { items: rows(page.items, summary), nextOffset };
        },
        { signal, member: "optional" },
      );
    },
    async detail(id, signal) {
      check(Number.isSafeInteger(id) && id > 0 && id <= 2147483647);
      return client.request(
        path + "/" + id,
        (value) => {
          const match = detail(value);
          check(match.matchId === id);
          return match;
        },
        { signal, member: "optional" },
      );
    },
  };
}
