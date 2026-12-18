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
const {
  createActivity,
  activityError,
  canSubmitActivity,
} = require("./src/data/activity.ts");
const { createMatches } = require("./src/data/matches.ts");
const origin = "https://example.invalid";
const prediction = {
  matchId: 42,
  teamId: 7,
  teamName: "First",
  submittedAtUtc: "2026-12-17T15:00:00Z",
  locksAtUtc: "2026-12-17T16:00:00Z",
};
const exactScore = {
  matchId: 42,
  firstTeamId: 7,
  secondTeamId: 8,
  bestOf: 3,
  firstScore: 0,
  secondScore: 2,
  submittedAtUtc: "2026-12-17T15:00:00Z",
  deadlineUtc: "2026-12-17T16:00:00Z",
  result: "correct",
  settledAtUtc: "2026-12-17T18:00:00Z",
};
const thought = {
  matchId: 42,
  body: "Original thought",
  createdAtUtc: "2026-12-17T15:00:00Z",
};
const authenticated = () => "test-token";

test("Step 4 writes send exact Bearer methods, paths and DTOs", async () => {
  const cases = [
    [
      { kind: "winner", teamId: 7 },
      "PUT",
      "prediction",
      { teamId: 7 },
      { prediction, exactScore: null },
    ],
    [
      {
        kind: "score",
        teamId: 8,
        opponentTeamId: 7,
        winsRequired: 2,
        losingScore: 0,
      },
      "PUT",
      "prediction/exact-score",
      { teamId: 8, opponentTeamId: 7, winsRequired: 2, losingScore: 0 },
      { prediction, exactScore },
    ],
    [{ kind: "deleteWinner" }, "DELETE", "prediction"],
    [{ kind: "deleteScore" }, "DELETE", "prediction/exact-score"],
    [
      { kind: "note", body: thought.body },
      "PUT",
      "note",
      { body: thought.body },
      thought,
    ],
    [
      { kind: "reflection", body: thought.body },
      "PUT",
      "reflection",
      { body: thought.body },
      thought,
    ],
  ];
  for (const [command, method, path, body, response] of cases) {
    const repo = createActivity(
      origin,
      async (url, options) => {
        assert.equal(url, origin + "/api/mobile/matches/42/" + path);
        assert.equal(options.method, method);
        assert.equal(options.headers.Authorization, "Bearer test-token");
        if (body) {
          assert.equal(options.headers["Content-Type"], "application/json");
          assert.deepEqual(JSON.parse(options.body), body);
        } else assert.equal(options.body, undefined);
        return response
          ? Response.json(response)
          : new Response(null, { status: 204 });
      },
      authenticated,
    );
    assert.deepEqual(await repo.write(42, command), response);
  }
});

test("guest writes stop locally and an expired bearer is reported as 401", async () => {
  const guest = createActivity(
    origin,
    () => assert.fail("Guest request sent"),
    () => null,
  );
  await assert.rejects(guest.write(42, { kind: "winner", teamId: 7 }), {
    status: 401,
  });
  const expired = createActivity(
    origin,
    async () => new Response(null, { status: 401 }),
    authenticated,
  );
  await assert.rejects(
    expired.write(42, { kind: "note", body: "Example" }),
    (error) =>
      error.status === 401 && /Sign in again/.test(activityError(error)),
  );
});

test("server lock and invalid scores remain failures, and locked controls use server flags", async () => {
  const winner = { kind: "winner", teamId: 7 };
  const score = { kind: "score", teamId: 7, winsRequired: 2 };
  const flags = {
    canPredict: false,
    exactScoreWinsRequired: 2,
    canWriteNote: false,
    canWriteReflection: true,
  };
  assert.equal(canSubmitActivity(flags, winner), false);
  assert.equal(canSubmitActivity(flags, { kind: "note" }), false);
  assert.equal(canSubmitActivity(flags, { kind: "reflection" }), true);
  assert.equal(
    canSubmitActivity(
      { ...flags, canPredict: true, exactScoreWinsRequired: 3 },
      score,
    ),
    false,
  );
  for (const [status, code, title] of [
    [409, "matchLocked", "Predictions are closed for this match."],
    [400, "invalidScore", "Invalid score."],
  ]) {
    const repo = createActivity(
      origin,
      async () =>
        Response.json(
          { status, code, title },
          { status, headers: { "Content-Type": "application/problem+json" } },
        ),
      authenticated,
    );
    await assert.rejects(
      repo.write(42, winner),
      (error) =>
        error.status === status &&
        error.problem.code === code &&
        activityError(error) === title,
    );
  }
});
test("caller state and stored scores are decoded on feed and detail", async () => {
  const summary = {
    source: "esports",
    matchId: 42,
    gameKey: "cs2",
    gameName: "CS2",
    provider: "pandascore",
    status: "finished",
    forfeit: false,
    scheduledAtUtc: null,
    startsAtUtc: null,
    sourceUpdatedAtUtc: null,
    teams: [null, null],
    scores: null,
    format: null,
    competition: null,
    prediction,
    exactScore,
  };
  const detail = {
    ...summary,
    note: thought,
    reflection: null,
    canPredict: false,
    exactScoreWinsRequired: null,
    canWriteNote: false,
    canWriteReflection: true,
    predictionDeadlineUtc: null,
    originalScheduledAtUtc: null,
    beganAtUtc: null,
    endedAtUtc: null,
    winnerTeamId: null,
    rosters: [],
    maps: [],
    verifiedMapsStatus: "notApplicable",
    verifiedMaps: [],
  };
  const snapshots = [{ items: [summary], nextOffset: null }, detail];
  const repo = createMatches(
    origin,
    async (_url, options) => {
      assert.equal(options.headers.Authorization, "Bearer test-token");
      return Response.json(snapshots.shift());
    },
    authenticated,
  );
  assert.equal(
    (await repo.list({ tab: "results", minTier: 0 })).items[0].prediction
      .teamId,
    7,
  );
  assert.deepEqual(await repo.detail(42), detail);
});
