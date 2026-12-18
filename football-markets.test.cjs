const assert = require("node:assert/strict");
const fs = require("node:fs");
const { test } = require("node:test");
const ts = require("typescript");

require.extensions[".ts"] = (module, filename) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  });
  module._compile(outputText, filename);
};

const { createFootball, mergeFootballPage } = require("./src/data/football.ts");
const { createMarkets, marketError } = require("./src/data/markets.ts");
const origin = "https://example.invalid";
const kickoff = "2026-12-19T18:00:00+00:00";
const footballKey = { source: "football", matchId: 500 };
const esportsKey = { source: "esports", matchId: 500 };

const fixture = {
  ...footballKey,
  gameKey: "football",
  competition: { id: 2001, name: "Champions League" },
  stage: "FINAL",
  status: "scheduled",
  statusLabel: "Scheduled",
  scheduledAtUtc: kickoff,
  teams: [
    {
      id: 610,
      name: "North FC",
      imageUrl: "https://crests.football-data.org/610.png",
      fallback: "NOR",
    },
    null,
  ],
  scores: null,
  predictions: [],
};

function pick(market, selection, mapId = null, outcome = "pending") {
  return {
    market,
    mapId,
    selection,
    outcome,
    submittedAtUtc: kickoff,
    deadlineUtc: null,
    settledAtUtc: outcome === "pending" ? null : kickoff,
  };
}

function market(market, options, fields = {}) {
  return {
    market,
    options,
    mapId: null,
    position: null,
    state: "open",
    canSubmit: true,
    deadlineUtc: null,
    reason: null,
    selection: null,
    ...fields,
  };
}

function state(key, markets) {
  return {
    ...key,
    serverTimeUtc: kickoff,
    feed: { state: "fresh", lastSyncUtc: kickoff },
    markets,
  };
}

test("Football feed forwards filters and opaque cursor and keeps optional Bearer scoped to the API", async () => {
  const cursor = "NDo5Ois_opaque";
  let member = null;
  const api = createFootball(
    origin,
    async (url, options) => {
      const request = new URL(url);
      assert.equal(request.pathname, "/api/mobile/matches");
      assert.equal(request.searchParams.get("source"), "football");
      assert.equal(request.searchParams.get("competitionId"), "2001");
      assert.equal(
        request.searchParams.get("tab"),
        member ? "completed" : "active",
      );
      assert.equal(request.searchParams.get("cursor"), member ? cursor : null);
      assert.equal(
        options.headers.Authorization,
        member ? "Bearer session" : undefined,
      );
      return Response.json({
        items: [fixture],
        nextCursor: member ? null : cursor,
        competitions: [fixture.competition],
      });
    },
    () => member,
  );
  const first = await api.list({ tab: "active", competitionId: 2001 });
  assert.equal(first.items[0].teams[1], null);
  assert.equal(first.items[0].teams[0].fallback, "NOR");
  assert.equal(first.nextCursor, cursor);
  member = "session";
  const next = await api.list({
    tab: "completed",
    competitionId: 2001,
    cursor: first.nextCursor,
  });
  assert.equal(mergeFootballPage(first.items, next).items.length, 1);
  assert.equal(next.nextCursor, null);
});

test("Football detail preserves final score periods, zero values, and server outcomes", async () => {
  const api = createFootball(
    origin,
    async (url, options) => {
      assert.equal(new URL(url).pathname, "/api/mobile/matches/football/500");
      assert.equal(options.headers.Authorization, "Bearer session");
      return Response.json({
        ...fixture,
        status: "finished",
        scores: { first: 0, second: 0 },
        duration: "penaltyShootout",
        footballScore: {
          regular: { home: 0, away: 0 },
          full: null,
          extraTime: null,
          penalties: { home: 4, away: 3 },
        },
        predictionDeadlineUtc: kickoff,
        participantsChanged: false,
        predictions: [pick("matchResult", { choice: "draw" }, null, "void")],
      });
    },
    () => "session",
  );
  const detail = await api.detail(500);
  assert.equal(detail.scores.first, 0);
  assert.equal(detail.footballScore.penalties.away, 3);
  assert.equal(detail.footballScore.regular.home, 0);
  assert.equal(detail.predictions[0].outcome, "void");
});

test("Football submits each server-offered category using the documented Bearer route and choice body", async () => {
  const choices = {
    matchResult: "draw",
    totalGoals: "under",
    bothTeamsToScore: "no",
    toQualify: "away",
  };
  const api = createMarkets(
    origin,
    async (url, options) => {
      const path = new URL(url).pathname;
      assert.equal(options.headers.Authorization, "Bearer session");
      if (options.method === "GET") {
        assert.equal(path, "/api/mobile/matches/football/500/markets");
        return Response.json(
          state(
            footballKey,
            Object.entries(choices).map(([key, choice]) =>
              market(key, [{ choice }]),
            ),
          ),
        );
      }
      assert.equal(options.method, "PUT");
      const category = path.split("/").at(-1);
      assert.equal(
        path,
        `/api/mobile/matches/football/500/predictions/${category}`,
      );
      assert.deepEqual(JSON.parse(options.body), { choice: choices[category] });
      return Response.json(pick(category, { choice: choices[category] }));
    },
    () => "session",
  );
  for (const entry of await api.read(footballKey))
    assert.deepEqual(
      (await api.save(footballKey, entry, entry.options[0])).selection,
      entry.options[0],
    );
});

test("Esports saves a signed map ID and a BO5 total at separate routes using server options", async () => {
  const api = createMarkets(
    origin,
    async (url, options) => {
      const path = new URL(url).pathname;
      assert.equal(options.headers.Authorization, "Bearer session");
      if (options.method === "GET") {
        assert.equal(path, "/api/mobile/matches/esports/500/markets");
        return Response.json(
          state(esportsKey, [
            market("seriesWinner", [{ teamId: 7 }]),
            market("mapWinner", [{ teamId: 7, teamName: "Wolves" }], {
              mapId: "-1",
              position: 1,
            }),
            market(
              "mapTotal",
              [
                { lineTwice: 7, side: "under" },
                { lineTwice: 9, side: "over" },
              ],
              {
                selection: pick("mapTotal", { lineTwice: 5, side: "under" }),
                selectionApplies: false,
              },
            ),
          ]),
        );
      }
      if (path === "/api/mobile/matches/esports/500/maps/-1/prediction") {
        assert.deepEqual(JSON.parse(options.body), { teamId: 7 });
        return Response.json(pick("mapWinner", { teamId: 7 }, "-1"));
      }
      assert.equal(
        path,
        "/api/mobile/matches/esports/500/predictions/map-total",
      );
      assert.deepEqual(JSON.parse(options.body), {
        lineTwice: 9,
        side: "over",
      });
      return Response.json(pick("mapTotal", { lineTwice: 9, side: "over" }));
    },
    () => "session",
  );
  const [map, total] = await api.read(esportsKey);
  assert.equal(map.position, 1);
  assert.equal(total.selectionApplies, false);
  assert.equal((await api.save(esportsKey, map, map.options[0])).mapId, "-1");
  assert.equal(
    (await api.save(esportsKey, total, total.options[1])).selection.lineTwice,
    9,
  );
});

test("Market conflicts surface the server error and refresh to the server's settled result", async () => {
  let locked = false;
  const api = createMarkets(
    origin,
    async (_, options) => {
      if (options.method === "PUT") {
        locked = true;
        return Response.json(
          { code: "marketLocked", title: "The market just closed." },
          {
            status: 409,
            headers: { "Content-Type": "application/problem+json" },
          },
        );
      }
      return Response.json(
        state(esportsKey, [
          market(
            "mapTotal",
            [{ lineTwice: 5, side: "under" }],
            locked
              ? {
                  state: "settled",
                  canSubmit: false,
                  reason: "deadlinePassed",
                  selection: pick(
                    "mapTotal",
                    { lineTwice: 5, side: "under" },
                    null,
                    "incorrect",
                  ),
                }
              : {},
          ),
        ]),
      );
    },
    () => "session",
  );
  const [open] = await api.read(esportsKey);
  await assert.rejects(api.save(esportsKey, open, open.options[0]), (error) => {
    assert.equal(error.status, 409);
    assert.equal(marketError(error), "The market just closed.");
    return true;
  });
  const [settled] = await api.read(esportsKey);
  assert.equal(settled.canSubmit, false);
  assert.equal(settled.selection.outcome, "incorrect");
  assert.throws(() => api.save(esportsKey, settled, settled.options[0]));
});

test("Market endpoints require a session and never issue a guest save", async () => {
  const api = createMarkets(
    origin,
    async () => assert.fail("Unexpected HTTP request"),
    () => null,
  );
  await assert.rejects(api.read(footballKey), { status: 401 });
  const selected = { choice: "home" };
  await assert.rejects(
    api.save(footballKey, market("matchResult", [selected]), selected),
    { status: 401 },
  );
});
