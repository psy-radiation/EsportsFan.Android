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
const { createMatches, mergePage } = require("./src/data/matches.ts");
const fixture = {
  matchId: 1042,
  source: "esports",
  gameKey: "dota2",
  gameName: "Dota 2",
  provider: "pandascore",
  status: "finished",
  scheduledAtUtc: "2026-12-17T16:00:00+00:00",
  startsAtUtc: "2026-12-17T16:03:00+00:00",
  sourceUpdatedAtUtc: "2026-12-17T17:45:00+00:00",
  teams: [
    {
      id: 1007,
      name: "Team One",
      imageUrl: "https://cdn.pandascore.co/images/team/example.png",
    },
    { id: 1008, name: "Team Two", imageUrl: null },
  ],
  format: { kind: "bestOf", numberOfGames: 3, bestOf: 3, label: "Best of 3" },
  scores: { first: 2, second: 0 },
  competition: {
    id: 1010,
    name: "Playoffs",
    displayName: "Example League · Playoffs",
    league: "Example League",
    series: null,
    tier: "S",
    imageUrl: null,
  },
  forfeit: false,
  originalScheduledAtUtc: null,
  beganAtUtc: "2026-12-17T16:03:00+00:00",
  endedAtUtc: "2026-12-17T17:43:00+00:00",
  winnerTeamId: 1007,
  rosters: [
    {
      teamId: 1007,
      forTournament: true,
      players: [
        { nickname: "Mid", imageUrl: null, nationality: "UA", role: "mid" },
      ],
    },
    { teamId: 1008, forTournament: false, players: [] },
  ],
  maps: [{ mapId: "-1", position: 1, winnerTeamId: 1007, voided: false }],
  verifiedMapsStatus: "available",
  verifiedMaps: [
    {
      position: 1,
      openDotaMatchId: "9000000001",
      externalUrl: "https://www.opendota.com/matches/9000000001",
      startedAtUtc: "2026-12-17T16:03:00+00:00",
      durationSeconds: 2120,
      firstTeamRadiant: true,
      radiantWon: true,
      radiantKills: 25,
      direKills: 12,
      picks: [
        {
          heroId: 1,
          name: "Anti-Mage",
          radiant: true,
          nickname: "Mid",
          imageUrl: null,
        },
      ],
    },
  ],
};
const origin = "https://example.invalid";
const json = (value) => Response.json(value);
function api(response) {
  return createMatches(origin, async () => response);
}
test("query forwards all server filters and omits authorization", async () => {
  for (const tab of ["active", "live", "upcoming", "postponed", "results"]) {
    const repo = createMatches(origin, async (url, options) => {
      const target = new URL(url);
      assert.equal(target.pathname, "/api/mobile/matches");
      assert.deepEqual(Object.fromEntries(target.searchParams), {
        tab,
        gameKey: "dota2",
        minTier: "4",
        limit: "10",
        offset: "20",
      });
      assert.equal(options.headers.Authorization, undefined);
      return json({ items: [], nextOffset: null });
    });
    assert.deepEqual(
      await repo.list({
        tab,
        gameKey: "dota2",
        minTier: 4,
        offset: 20,
        limit: 10,
      }),
      { items: [], nextOffset: null },
    );
  }
});
test("mapping preserves zero, TBD teams, nullable competition, unknown status and map IDs", async () => {
  const page = await api(
    json({
      items: [
        {
          ...fixture,
          status: "future",
          gameKey: null,
          teams: [null, null],
          competition: null,
          format: null,
        },
      ],
      nextOffset: 1,
    }),
  ).list({ tab: "active", minTier: 0 });
  assert.equal(page.items[0].teams[0], null);
  assert.equal(page.items[0].scores.second, 0);
  assert.equal(page.items[0].status, "unknown");
  const match = await createMatches(origin, async (url) => {
    assert.equal(url, origin + "/api/mobile/matches/1042");
    return json(fixture);
  }).detail(1042);
  assert.deepEqual(match, {
    ...fixture,
    prediction: null,
    exactScore: null,
    note: null,
    reflection: null,
    predictionDeadlineUtc: null,
    canPredict: false,
    exactScoreWinsRequired: null,
    canWriteNote: false,
    canWriteReflection: false,
  });
});
test("paging merges revisions by match ID", () => {
  const updated = { ...fixture, scores: null };
  const result = mergePage([fixture], {
    items: [updated, { ...fixture, matchId: 1043 }],
    nextOffset: null,
  });
  assert.deepEqual(
    result.items.map((m) => m.matchId),
    [1042, 1043],
  );
  assert.equal(result.items[0].scores, null);
});
test("errors preserve status and reject wrong IDs, malformed pages and HTML", async () => {
  await assert.rejects(api(new Response(null, { status: 404 })).detail(1), {
    status: 404,
  });
  await assert.rejects(
    api(new Response(null, { status: 400 })).list({ tab: "live", minTier: 6 }),
    { status: 400 },
  );
  await assert.rejects(api(json(fixture)).detail(1), /Invalid match/);
  for (const page of [
    { items: [{ ...fixture, teams: [] }], nextOffset: null },
    { items: [], nextOffset: 0 },
  ]) {
    await assert.rejects(
      api(json(page)).list({ tab: "active", minTier: 0 }),
      /Invalid match/,
    );
  }
  await assert.rejects(api(new Response("<html>")).detail(1), /JSON/);
});
test("filter changes can cancel pending transport", async () => {
  const controller = new AbortController();
  const repo = createMatches(
    origin,
    (_, options) =>
      new Promise((resolve, reject) => {
        options.signal.addEventListener("abort", () =>
          reject(new Error("Canceled")),
        );
      }),
  );
  const request = repo.list({ tab: "active", minTier: 0 }, controller.signal);
  controller.abort();
  await assert.rejects(request, /Canceled/);
});
