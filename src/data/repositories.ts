import type {
  Game,
  MatchKey,
  MemberSummary,
  MarketStateResponse,
} from "./models";
import type { MatchPage, MatchDetail } from "./matches";
export type FeedQuery = {
  tab: "active" | "live" | "upcoming" | "postponed" | "results" | "completed";
  gameKey?: Game;
  minTier: number;
  offset?: number;
  limit?: number;
};
export interface MatchRepository {
  list(query: FeedQuery, signal?: AbortSignal): Promise<MatchPage>;
  detail(id: number, signal?: AbortSignal): Promise<MatchDetail>;
}
export interface MemberRepository {
  me(signal?: AbortSignal): Promise<MemberSummary>;
  markets(key: MatchKey, signal?: AbortSignal): Promise<MarketStateResponse>;
}
