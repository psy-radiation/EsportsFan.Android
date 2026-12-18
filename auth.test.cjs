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
const { createSession } = require("./src/data/auth.ts");
const { createClient } = require("./src/data/http.ts");
const origin = "https://esports-fan.org";
const input = {
  email: "fan@example.invalid",
  password: " password with spaces ",
};
const user = { id: "test-id", userName: input.email, email: null };
const jwt = {
  accessToken: "sample.jwt.token",
  expiresAt: new Date(Date.now() + 60000).toISOString(),
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type":
        status === 200 ? "application/json" : "application/problem+json",
    },
  });

function fixture(...responses) {
  let saved = JSON.stringify({ origin, ...jwt });
  const store = {
    read: async () => saved,
    write: async (value) => {
      saved = value;
    },
    clear: async () => {
      saved = null;
    },
  };
  const requests = [];
  const start = (url = origin) =>
    createSession(url, store, async (requestUrl, options) => {
      requests.push({ url: requestUrl, ...options });
      assert.ok(responses.length, "Unexpected HTTP request");
      const response = responses.shift();
      if (response instanceof Error) throw response;
      return response;
    });
  return { start, store, requests };
}

test("login persists only origin and JWT data, and a cold restore sends Bearer to /me", async () => {
  const { start, store, requests } = fixture(
    json({ ...jwt, user }),
    json({ ...user, userName: "Updated" }),
  );
  assert.deepEqual((await start().signIn(input)).user, user);
  assert.deepEqual(JSON.parse(await store.read()), { origin, ...jwt });
  assert.equal(requests[0].url, origin + "/api/mobile/auth/login");
  assert.equal(requests[0].method, "POST");
  assert.deepEqual(JSON.parse(requests[0].body), input);
  assert.equal(requests[0].headers.Authorization, undefined);
  assert.equal(requests[0].redirect, "error");
  assert.equal((await start().restore()).user.userName, "Updated");
  assert.equal(requests[1].url, origin + "/api/mobile/auth/me");
  assert.equal(requests[1].method, "GET");
  assert.equal(requests[1].headers.Authorization, "Bearer " + jwt.accessToken);
  assert.equal(requests[1].credentials, "omit");
});

test("a /me 401 and explicit sign-out clear local storage", async () => {
  const { start, store, requests } = fixture(
    new Response(null, { status: 401 }),
  );
  assert.equal(await start().restore(), null);
  assert.equal(await store.read(), null);
  await store.write(JSON.stringify({ origin, ...jwt }));
  await start().clear();
  assert.equal(await store.read(), null);
  assert.equal(requests.length, 1);
});

test("connection failure retains the token for retry", async () => {
  const { start, store } = fixture(new TypeError("Offline"), json(user));
  const session = start();
  await assert.rejects(session.restore(), /Offline/);
  assert.equal(JSON.parse(await store.read()).accessToken, jwt.accessToken);
  assert.deepEqual((await session.restore()).user, user);
});

test("other origins and expired credentials are discarded", async () => {
  const { start, store, requests } = fixture();
  assert.equal(await start("https://dev.example.invalid:7443").restore(), null);
  assert.equal(await store.read(), null);
  await store.write(
    JSON.stringify({ origin, ...jwt, expiresAt: "2000-01-01T00:00:00Z" }),
  );
  assert.equal(await start().restore(), null);
  assert.equal(await store.read(), null);
  assert.equal(requests.length, 0);
});

test("validation and malformed login responses never write a token", async () => {
  const { start, store } = fixture(
    json({ errors: { Email: ["Invalid email."] } }, 400),
    json({ ...jwt, user: {} }),
  );
  await store.clear();
  await assert.rejects(
    start().signIn(input),
    (error) =>
      error.status === 400 &&
      error.problem.errors.Email[0] === "Invalid email.",
  );
  await assert.rejects(start().signIn(input), /Invalid account/);
  assert.equal(await store.read(), null);
});

test("the HTTP client rejects HTTP and cross-origin requests before reading the token", async () => {
  const unexpected = () => assert.fail("Request must be rejected first");
  await assert.rejects(
    createClient("http://localhost:5000", unexpected, unexpected).request(
      "/api/mobile/auth/me",
      unexpected,
      { member: true },
    ),
    /HTTPS/,
  );
  await assert.rejects(
    createClient(origin, unexpected, unexpected).request(
      "https://other.example.invalid",
      unexpected,
      { member: true },
    ),
    /origin/,
  );
});
