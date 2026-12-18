export const games = {
  cs2: "Counter-Strike 2",
  dota2: "Dota 2",
  valorant: "VALORANT",
  "league-of-legends": "League of Legends",
};
export type Game = keyof typeof games;
export const tiers = ["D", "C", "B", "A", "S"] as const;
export type Tier = (typeof tiers)[number];
export type MatchKey = { source: "esports" | "football"; matchId: number };
export type MemberSummary = {
  memberId: string;
  displayName: string;
  avatarUrl: string | null;
};
export type Thought = {
  kind: "note" | "reflection";
  body: string;
  createdAtUtc: string;
};
type Selection =
  | { teamId: number }
  | {
      winnerTeamId: number;
      opponentTeamId: number;
      winsRequired: number;
      losingScore: number;
    }
  | { lineTwice: number; side: "over" | "under" }
  | { choice: "home" | "draw" | "away" | "over" | "under" | "yes" | "no" };
export type MarketStateResponse = MatchKey & {
  serverTimeUtc: string;
  feed: {
    state: "fresh" | "stale" | "unknown";
    lastSyncUtc: string | null;
    suggestedRefreshSeconds: number | null;
  };
  markets: Array<{
    market:
      | "seriesWinner"
      | "exactSeriesScore"
      | "mapWinner"
      | "mapTotal"
      | "matchResult"
      | "totalGoals"
      | "bothTeamsToScore"
      | "toQualify";
    // Opaque within this match, including pre-match values like "-1".
    mapId?: string;
    position?: number;
    state:
      | "open"
      | "closed"
      | "waitingForFeed"
      | "unavailable"
      | "settled"
      | "void"
      | "unknown";
    canSubmit: boolean;
    deadlineUtc: string | null;
    reason: string | null;
    options: Selection[];
    selection: Selection | null;
  }>;
  thoughts: {
    canWriteNote: boolean;
    canWriteReflection: boolean;
    note: Thought | null;
    reflection: Thought | null;
  };
};
