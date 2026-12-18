import { apiOrigin, createClient } from "./http";
import {
  check,
  record,
  rows,
  optional,
  text,
  integer,
  flag,
  time,
} from "./decode";

function member(value: unknown) {
  const m = record(value);
  return {
    memberId: text(m.memberId),
    displayName: text(m.displayName),
    avatarUrl: optional(m.avatarUrl, text),
  };
}
function relationship(value: unknown) {
  const r = record(value);
  const state = text(r.state);
  check(
    state === "none" ||
      state === "incoming" ||
      state === "outgoing" ||
      state === "friends",
  );
  return { state, requestId: optional(r.requestId, text) };
}
function counts(value: unknown) {
  const s = record(value);
  return { correct: integer(s.correct), incorrect: integer(s.incorrect) };
}
function breakdown(value: unknown) {
  const s = record(value);
  return {
    winner: counts(s.winner),
    exactScore: counts(s.exactScore),
    totals: counts(s.totals),
    mapWinner: optional(s.mapWinner, counts),
  };
}
function profile(value: unknown) {
  const p = record(value);
  const s = record(p.stats);
  return {
    ...member(p),
    isOwner: flag(p.isOwner),
    relationship: optional(p.relationship, relationship),
    favoriteGameKeys: rows(p.favoriteGameKeys, text),
    favoriteTeams: rows(p.favoriteTeams, (value) => {
      const t = record(value);
      return {
        teamId: integer(t.teamId),
        gameKey: optional(t.gameKey, text),
        name: optional(t.name, text),
        imageUrl: optional(t.imageUrl, text),
      };
    }),
    stats: {
      ...counts(s),
      total: integer(s.total),
      all: breakdown(s.all),
      tierOne: breakdown(s.tierOne),
      tierOneOverall: counts(s.tierOneOverall),
    },
  };
}
function thought(value: unknown) {
  const t = record(value);
  return { body: text(t.body), createdAtUtc: time(t.createdAtUtc) };
}
function pick(value: unknown) {
  const p = record(value);
  return {
    market: text(p.market),
    marketLabel: text(p.marketLabel),
    selection: text(p.selection),
    teamId: optional(p.teamId, integer),
    footballChoice: optional(p.footballChoice, text),
    firstScore: optional(p.firstScore, integer),
    secondScore: optional(p.secondScore, integer),
    mapId: optional(p.mapId, text),
    selectionImageUrl: optional(p.selectionImageUrl, text),
    outcome: text(p.outcome),
    submittedAtUtc: time(p.submittedAtUtc),
    settledAtUtc: optional(p.settledAtUtc, time),
  };
}
function historyMatch(value: unknown) {
  const m = record(value);
  const source = text(m.source);
  check(source === "esports" || source === "football");
  return {
    source,
    matchId: integer(m.matchId),
    gameKey: optional(m.gameKey, text),
    competition: optional(m.competition, text),
    firstTeam: optional(m.firstTeam, text),
    secondTeam: optional(m.secondTeam, text),
    firstTeamImageUrl: optional(m.firstTeamImageUrl, text),
    secondTeamImageUrl: optional(m.secondTeamImageUrl, text),
    matchAvailable: flag(m.matchAvailable),
    mobileMatchAvailable: flag(m.mobileMatchAvailable),
    activityAtUtc: time(m.activityAtUtc),
    picks: rows(m.picks, pick),
    note: optional(m.note, thought),
    reflection: optional(m.reflection, thought),
  };
}
function friend(value: unknown) {
  const m = record(value);
  const link = relationship(m);
  check(link.state !== "none");
  return { ...member(m), ...link, state: link.state };
}
const guid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
export function avatarAddress(origin: string, path: string | null) {
  const id = path?.match(/^\/api\/mobile\/avatars\/([^/]+)$/)?.[1];
  return id && guid.test(id) ? apiOrigin(origin) + path : null;
}
function subject(id: string | undefined) {
  if (id === undefined) return "/api/mobile/me";
  check(guid.test(id));
  return "/api/mobile/members/" + id;
}
export type MemberProfile = ReturnType<typeof profile>;
export type CommunityMember = ReturnType<typeof member>;
export type HistoryMatch = ReturnType<typeof historyMatch>;
export type FriendState = "incoming" | "outgoing" | "friends";
export type Friend = ReturnType<typeof friend>;

export function createCommunity(
  origin: string,
  requestFetch: typeof fetch,
  token: () => string | null,
) {
  const client = createClient(origin, token, requestFetch);
  return {
    async profile(id: string | undefined, signal?: AbortSignal) {
      return client.request(
        id === undefined ? subject(id) + "/profile" : subject(id),
        profile,
        { member: true, signal },
      );
    },
    async history(id: string | undefined, page: number, signal?: AbortSignal) {
      return client.request(
        subject(id) + "/history?page=" + page,
        (value) => {
          const body = record(value);
          check(integer(body.page) === page);
          return {
            page,
            hasNext: flag(body.hasNext),
            items: rows(body.items, historyMatch),
          };
        },
        { member: true, signal },
      );
    },
    search(query: string, signal?: AbortSignal) {
      return client.request(
        "/api/mobile/members/search?q=" + encodeURIComponent(query.trim()),
        (value) => rows(record(value).items, member),
        { member: true, signal },
      );
    },
    friends(state: FriendState, offset: number, signal?: AbortSignal) {
      return client.request(
        "/api/mobile/me/friends?" +
          new URLSearchParams({ state, offset: String(offset), limit: "20" }),
        (value) => {
          const body = record(value);
          const nextOffset = optional(body.nextOffset, integer);
          check(nextOffset === null || nextOffset > offset);
          return { items: rows(body.items, friend), nextOffset };
        },
        { member: true, signal },
      );
    },
  };
}
