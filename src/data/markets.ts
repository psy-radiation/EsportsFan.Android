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
import { ApiError, createClient } from "./http";
import type { MatchKey } from "./models";

export const footballMarkets = {
  matchResult: ["home", "draw", "away"],
  totalGoals: ["under", "over"],
  bothTeamsToScore: ["yes", "no"],
  toQualify: ["home", "away"],
} as const;
export type FootballMarket = keyof typeof footballMarkets;
type Choice = (typeof footballMarkets)[FootballMarket][number];
type MarketKey = FootballMarket | "mapWinner" | "mapTotal";
type Option =
  | { choice: Choice }
  | { teamId: number; teamName?: string }
  | { lineTwice: number; side: "over" | "under" };

export type MarketOption = Option;
export type SavedSelection = ReturnType<typeof decodeSelection>;
export type Market = ReturnType<typeof decodeMarket>;

function isFootballMarket(key: string): key is FootballMarket {
  return Object.hasOwn(footballMarkets, key);
}

function marketKey(value: unknown): MarketKey {
  const key = text(value);
  check(isFootballMarket(key) || key === "mapWinner" || key === "mapTotal");
  return key;
}

function option(key: MarketKey, value: unknown): Option {
  const row = record(value);
  if (isFootballMarket(key)) {
    const choice = text(row.choice);
    check((footballMarkets[key] as readonly string[]).includes(choice));
    return { choice: choice as Choice };
  }
  if (key === "mapWinner") {
    const teamId = integer(row.teamId);
    check(teamId > 0);
    return {
      teamId,
      teamName: row.teamName === undefined ? undefined : text(row.teamName),
    };
  }
  const lineTwice = integer(row.lineTwice);
  const side = text(row.side);
  check(lineTwice > 0 && (side === "over" || side === "under"));
  return { lineTwice, side };
}

function mapIdFor(key: MarketKey, value: unknown) {
  if (key !== "mapWinner") {
    check(value === null);
    return null;
  }
  const id = text(value);
  check(/^-?[1-9]\d*$/.test(id));
  return id;
}

export function decodeSelection(value: unknown) {
  const row = record(value);
  const market = marketKey(row.market);
  const outcome = text(row.outcome);
  check(
    outcome === "pending" ||
      outcome === "correct" ||
      outcome === "incorrect" ||
      outcome === "void" ||
      outcome === "unavailable",
  );
  return {
    market,
    mapId: mapIdFor(market, row.mapId),
    selection: option(market, row.selection),
    submittedAtUtc: time(row.submittedAtUtc),
    deadlineUtc: optional(row.deadlineUtc, time),
    outcome,
    settledAtUtc: optional(row.settledAtUtc, time),
  } as const;
}

function decodeMarket(value: unknown) {
  const row = record(value);
  const market = marketKey(row.market);
  const mapId = mapIdFor(market, row.mapId);
  const position = optional(row.position, integer);
  check(
    market === "mapWinner"
      ? position !== null && position > 0
      : position === null,
  );
  const selection = optional(row.selection, decodeSelection);
  check(
    !selection || (selection.market === market && selection.mapId === mapId),
  );
  return {
    market,
    mapId,
    position,
    state: text(row.state),
    canSubmit: flag(row.canSubmit),
    deadlineUtc: optional(row.deadlineUtc, time),
    reason: optional(row.reason, text),
    options: rows(row.options, (entry) => option(market, entry)),
    selection,
    selectionApplies:
      row.selectionApplies === undefined ? true : flag(row.selectionApplies),
  };
}

function matchPath(key: MatchKey) {
  check(Number.isSafeInteger(key.matchId) && key.matchId > 0);
  return `/api/mobile/matches/${key.source}/${key.matchId}`;
}

export function optionKey(value: Option) {
  if ("choice" in value) return value.choice;
  if ("teamId" in value) return String(value.teamId);
  return `${value.lineTwice}/${value.side}`;
}

export function marketKeyForRow(market: Market) {
  return market.mapId ?? market.market;
}

export function createMarkets(
  origin: string,
  fetcher: typeof fetch,
  token: () => string | null,
) {
  const client = createClient(origin, token, fetcher);
  return {
    read(key: MatchKey, signal?: AbortSignal) {
      return client.request(
        `${matchPath(key)}/markets`,
        (value) => {
          const row = record(value);
          check(row.source === key.source && row.matchId === key.matchId);
          const markets = rows(row.markets, (item) => {
            const entry = record(item);
            if (
              entry.market === "seriesWinner" ||
              entry.market === "exactSeriesScore"
            )
              return null;
            const market = decodeMarket(entry);
            check(
              isFootballMarket(market.market) === (key.source === "football"),
            );
            return market;
          }).filter((item) => item !== null);
          return markets;
        },
        { member: true, signal },
      );
    },
    save(
      key: MatchKey,
      market: Market,
      selected: Option,
      signal?: AbortSignal,
    ) {
      check(
        market.canSubmit &&
          market.options.some(
            (item) => optionKey(item) === optionKey(selected),
          ),
      );
      const base = matchPath(key);
      let path: string;
      let body: object;
      if (
        isFootballMarket(market.market) &&
        key.source === "football" &&
        "choice" in selected
      ) {
        path = `${base}/predictions/${market.market}`;
        body = { choice: selected.choice };
      } else if (
        key.source === "esports" &&
        market.market === "mapWinner" &&
        "teamId" in selected
      ) {
        path = `${base}/maps/${mapIdFor(market.market, market.mapId)}/prediction`;
        body = { teamId: selected.teamId };
      } else {
        check(
          key.source === "esports" &&
            market.market === "mapTotal" &&
            "lineTwice" in selected,
        );
        path = `${base}/predictions/map-total`;
        body = { lineTwice: selected.lineTwice, side: selected.side };
      }
      return client.request(
        path,
        (value) => {
          const saved = decodeSelection(value);
          check(saved.market === market.market && saved.mapId === market.mapId);
          return saved;
        },
        { member: true, method: "PUT", body, signal },
      );
    },
  };
}

export function marketError(error: unknown) {
  if (error instanceof ApiError) {
    if (error.status === 409)
      return (
        error.problem?.title ??
        "This prediction is locked or waiting for a match update."
      );
    if (error.status === 400) {
      const fieldErrors = Object.values(error.problem?.errors ?? {})
        .flat()
        .filter((value) => typeof value === "string");
      return (
        fieldErrors.join(" ") ||
        error.problem?.title ||
        "Choose an available prediction option."
      );
    }
    if (error.status === 404) return "This prediction market is unavailable.";
  }
  return "Could not save the prediction. Check the latest market state and try again.";
}
