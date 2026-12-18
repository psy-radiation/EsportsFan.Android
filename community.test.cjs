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

const { createCommunity, avatarAddress } = require("./src/data/community.ts");
const profile = {
  memberId: "819fe3a9-6782-4d6a-8e90-de2ed69a1e50",
  displayName: "Example Fan",
  avatarUrl: "/api/mobile/avatars/b737f8dc-c20b-4c11-a3b4-622ac36aa893",
  isOwner: false,
  favoriteGameKeys: ["dota2"],
  favoriteTeams: [
    { teamId: 7, gameKey: "dota2", name: "Wolves", imageUrl: null },
  ],
  relationship: { state: "none", requestId: null },
  stats: {
    total: 3,
    correct: 1,
    incorrect: 1,
    all: {
      winner: { correct: 1, incorrect: 1 },
      exactScore: { correct: 0, incorrect: 0 },
      totals: { correct: 0, incorrect: 0 },
      mapWinner: null,
    },
    tierOne: {
      winner: { correct: 1, incorrect: 0 },
      exactScore: { correct: 0, incorrect: 0 },
      totals: { correct: 0, incorrect: 0 },
      mapWinner: null,
    },
    tierOneOverall: { correct: 1, incorrect: 0 },
  },
};
const history = {
  page: 1,
  hasNext: false,
  items: [
    {
      source: "esports",
      matchId: 42,
      gameKey: "dota2",
      competition: "Example Series",
      firstTeam: "Wolves",
      secondTeam: "Foxes",
      firstTeamImageUrl: null,
      secondTeamImageUrl: null,
      matchAvailable: true,
      mobileMatchAvailable: true,
      activityAtUtc: "2026-12-17T15:00:00+00:00",
      picks: [
        {
          market: "seriesWinner",
          marketLabel: "Series winner",
          selection: "Wolves",
          teamId: 7,
          footballChoice: null,
          firstScore: null,
          secondScore: null,
          mapId: null,
          selectionImageUrl: null,
          outcome: "correct",
          submittedAtUtc: "2026-12-17T15:00:00+00:00",
          settledAtUtc: null,
        },
      ],
      note: {
        body: "Wolves looked stronger on this patch.",
        createdAtUtc: "2026-12-17T14:58:00+00:00",
      },
      reflection: null,
    },
  ],
};
const search = {
  items: [
    {
      memberId: "819fe3a9-6782-4d6a-8e90-de2ed69a1e50",
      displayName: "Example Fan",
      avatarUrl: null,
    },
  ],
};
const friends = {
  items: [
    {
      memberId: "819fe3a9-6782-4d6a-8e90-de2ed69a1e50",
      displayName: "Example Fan",
      avatarUrl: null,
      state: "incoming",
      requestId: "7e1681e9-6707-4798-bd42-5bbb741805d7",
    },
  ],
  nextOffset: null,
};
const origin = "https://example.invalid";
const id = profile.memberId;
function repository(handler, token = "jwt") {
  return createCommunity(
    origin,
    async (url, options) => {
      assert.equal(options.method, "GET");
      assert.equal(options.credentials, "omit");
      assert.equal(options.redirect, "error");
      assert.equal(options.headers.Authorization, "Bearer " + token);
      return handler(new URL(url), options);
    },
    () => token,
  );
}
test("own and member profile use the correct route and preserve server counts and favorites", async () => {
  const seen = [];
  const repo = repository((url) => {
    seen.push(url.pathname);
    return Response.json(
      url.pathname.endsWith("/profile")
        ? { ...profile, isOwner: true, relationship: null }
        : profile,
    );
  });
  const own = await repo.profile();
  assert.equal(own.isOwner, true);
  assert.equal(own.relationship, null);
  assert.deepEqual(await repo.profile(id), profile);
  assert.deepEqual(seen, [
    "/api/mobile/me/profile",
    "/api/mobile/members/" + id,
  ]);
});
test("history pagination preserves fixture identity, notes and stored outcomes", async () => {
  const paths = [];
  const repo = repository((url) => {
    paths.push(url.pathname + url.search);
    if (url.searchParams.get("page") === "1")
      return Response.json({ ...history, hasNext: true });
    return Response.json({
      page: 2,
      hasNext: false,
      items: [
        {
          ...history.items[0],
          source: "football",
          picks: [],
          mobileMatchAvailable: false,
        },
      ],
    });
  });
  const page1 = await repo.history(undefined, 1);
  assert.equal(page1.hasNext, true);
  assert.equal(page1.items[0].picks[0].outcome, "correct");
  const page2 = await repo.history(id, page1.page + 1);
  assert.equal(page2.hasNext, false);
  assert.equal(page2.items[0].mobileMatchAvailable, false);
  assert.equal(page2.items[0].note.body, history.items[0].note.body);
  assert.deepEqual(paths, [
    "/api/mobile/me/history?page=1",
    "/api/mobile/members/" + id + "/history?page=2",
  ]);
});
test("relationship lists follow nextOffset and search preserves literal query characters", async () => {
  const repo = repository((url) => {
    if (url.pathname.endsWith("/search")) {
      assert.equal(url.searchParams.get("q"), "Fan & Co+?");
      return Response.json(search);
    }
    assert.equal(url.pathname, "/api/mobile/me/friends");
    assert.equal(url.searchParams.get("state"), "incoming");
    assert.equal(url.searchParams.get("limit"), "20");
    return Response.json(
      url.searchParams.get("offset") === "0"
        ? { ...friends, nextOffset: 20 }
        : friends,
    );
  });
  const first = await repo.friends("incoming", 0);
  assert.equal(first.nextOffset, 20);
  assert.deepEqual(await repo.friends("incoming", first.nextOffset), friends);
  assert.deepEqual(await repo.search(" Fan & Co+? "), search.items);
});
test("empty search, relationships and history decode as successful empty states", async () => {
  const repo = repository((url) =>
    Response.json(
      url.pathname.endsWith("search")
        ? { items: [] }
        : url.pathname.endsWith("history")
          ? { page: 1, hasNext: false, items: [] }
          : { items: [], nextOffset: null },
    ),
  );
  assert.deepEqual(await repo.search("missing"), []);
  assert.deepEqual(await repo.friends("friends", 0), {
    items: [],
    nextOffset: null,
  });
  assert.deepEqual(await repo.history(undefined, 1), {
    page: 1,
    hasNext: false,
    items: [],
  });
});
test("401 and 404 remain distinct and malformed responses fail", async () => {
  for (const status of [401, 404]) {
    const repo = repository(() => new Response(null, { status }));
    await assert.rejects(repo.profile(id), { status });
  }
  const guest = createCommunity(
    origin,
    () => assert.fail("No guest request expected"),
    () => null,
  );
  await assert.rejects(guest.search("Fan"), { status: 401 });
  await assert.rejects(
    repository(() =>
      Response.json({ page: 1, hasNext: false, items: [] }),
    ).history(id, 2),
    /Invalid/,
  );
  await assert.rejects(
    repository(() => Response.json({ nextOffset: 0, items: [] })).friends(
      "friends",
      0,
    ),
    /Invalid/,
  );
});
test("private avatar URLs stay on the configured origin", () => {
  assert.equal(
    avatarAddress(origin, profile.avatarUrl),
    origin + profile.avatarUrl,
  );
  for (const value of [
    null,
    "https://evil.invalid" + profile.avatarUrl,
    "//evil.invalid" + profile.avatarUrl,
    profile.avatarUrl + "?x=1",
    "/api/mobile/avatars/../auth/me",
  ]) {
    assert.equal(avatarAddress(origin, value), null);
  }
});

const { winRate } = require("./src/ui/winRate.ts");

test("profile category rates use rounded settled percentages and prediction colors", () => {
  for (const [correct, incorrect, label, color] of [
    [11, 7, "61%", "text-success"],
    [6, 13, "32%", "text-prediction-loss"],
    [1, 1, "50%", "text-muted-text"],
    [100, 99, "50%", "text-muted-text"],
    [0, 0, "—", "text-muted-text"],
    [0, 3, "0%", "text-prediction-loss"],
    [3, 0, "100%", "text-success"],
  ]) {
    assert.deepEqual(winRate({ correct, incorrect }), { label, color });
  }
});
