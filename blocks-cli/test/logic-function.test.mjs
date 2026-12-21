import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import test from "node:test";

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");
process.env.BLOCKS_NO_UPDATE_CHECK = "1";

const PROJECT = "target-project";
const ROOT_TENANT = "alpha-root";
const CHANGES_PATH = "/workspace/changes";
// What the Azure Application Gateway WAF answers: an HTML page, no Blocks body.
const FIREWALL_PAGE = "<html><head><title>403 Forbidden</title></head><body><center><h1>403 Forbidden</h1></center><hr><center>Microsoft-Azure-Application-Gateway/v2</center></body></html>";
const sha = (text) => createHash("sha256").update(text, "utf8").digest("hex");

async function makeWorkspace() {
  const base = await mkdtemp(join(tmpdir(), "blocks-fn-app-"));
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(cwd, { recursive: true });
  await mkdir(configDir, { recursive: true });
  return { base, cwd, configDir };
}

async function writeProjectAuth(configDir, apiUrl) {
  const profile = {
    apiUrl,
    clientId: "client-id",
    createdAt: "2026-01-01T00:00:00.000Z",
    oidcUrl: "https://iam.example.test",
    osUrl: apiUrl,
    rootTenantId: ROOT_TENANT,
    scope: "openid profile offline_access",
    updatedAt: "2026-01-01T00:00:00.000Z",
    selectedProject: { tenantId: PROJECT }
  };
  await writeFile(join(configDir, "config.json"), `${JSON.stringify({ activeAccount: "alpha", accounts: { alpha: profile } }, null, 2)}\n`);
  await writeFile(join(configDir, "tokens.json"), `${JSON.stringify({
    accounts: { alpha: { accountTenant: ROOT_TENANT, projects: { [PROJECT]: { accessToken: "alpha-target-token", expiresAt: new Date(Date.now() + 3_600_000).toISOString() } } } }
  }, null, 2)}\n`);
}

// Strict flags: a flag the catalog does not know fails the command, so each test also proves the catalog.
function testEnv(configDir) {
  return { ...process.env, BLOCKS_CONFIG_DIR: configDir, BLOCKS_SECRET_STORE: "file", BLOCKS_OPEN_BROWSER: "0", BLOCKS_STRICT_FLAGS: "1" };
}

function run(args, { cwd, env }) {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, [bin, ...args], { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    const stdout = [];
    const stderr = [];
    const timer = setTimeout(() => child.kill("SIGTERM"), 60_000);
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("close", (status) => {
      clearTimeout(timer);
      resolveRun({ status, stderr: Buffer.concat(stderr).toString("utf8"), stdout: Buffer.concat(stdout).toString("utf8") });
    });
  });
}

const ctx = (url) => ["--account", "alpha", "--project", PROJECT, "--api-url", url, "--json"];

const OS = "/logic/v4/functionapp";
const PROJECT_BEARER = "Bearer alpha-target-token";
const AS_IMPERSONATED = "--as-impersonated";
const NEEDS_TOKEN = "needs-token";
const DEPLOY_ID = "d0123456789abcdef0123";
const LIB_FILE = "lib/index.ts";
const ORDERS_FILE = "functions/orders.ts";
const ORDERS_SETTINGS = ".blocks/functions/orders.json";
const APP_DIR = "functions-app";
const JSON_TYPE = "application/json";
const ORDERS_RESOURCE = "fn::orders::abcd1234";
const LIB_THEIRS = "export const x = 'theirs';\n";
const LIB_MINE = "export const x = 'mine';\n";
const VISIBILITY_FLAG = "--visibility";
const INTERVAL_FLAG = "--interval-ms";
const NEW_LIB_TEXT = "export const y = 1;\n";
const MINE_TEXT = "export const mine = 1;\n";

const START_FILES = {
  [ORDERS_FILE]: "const handler: FnHandler = async () => ({ ok: true });\nexport default handler;\n",
  [ORDERS_SETTINGS]: "{\n  \"visibility\": \"private\",\n  \"triggers\": [\"http\"],\n  \"access\": { \"resource\": \"fn::orders::abcd1234\" }\n}\n",
  [LIB_FILE]: "export const x = 1;\n"
};

/** One answer of the fake server: JSON (default) or raw text, with optional headers. */
const answer = (status, body, headers = {}) => ({ status, body, headers });
const noContent = () => ({ status: 204, raw: "" });

function fileView(state) {
  return Object.entries(state.files).map(([path, content]) => {
    let status = "modified";
    if (state.base[path] === undefined) status = "added";
    else if (state.base[path] === content) status = "unchanged";
    return { path, hash: sha(content), size: Buffer.byteLength(content), status };
  });
}

function applyOps(state, ops) {
  for (const op of ops) {
    if (op.op === "put") state.files[op.path] = op.content;
    if (op.op === "delete") delete state.files[op.path];
  }
  state.version += 1;
}

function changes(state, options, call) {
  if (call.body.expectedVersion !== state.version) return answer(409, { code: "FN_CONFLICT", message: "The draft changed." });
  const sent = state.requests.filter((r) => r.path === `${OS}${CHANGES_PATH}`).length;
  if (options.changesRefused) return answer(400, { code: "FN_BAD_REQUEST", message: "Refused." });
  if (options.firewall && call.body.ops.some((op) => /\b(?:const|let)\s+(\w+)[\s\S]*export\s+default\s+\1\b/.test(op.content ?? ""))) {
    return { status: 403, raw: FIREWALL_PAGE, headers: { "content-type": "text/html" } };
  }
  if (options.failChangesAfter !== undefined && sent > options.failChangesAfter) return answer(503, { code: "FN_UNAVAILABLE", message: "Try again." });
  applyOps(state, call.body.ops);
  return answer(200, { version: state.version, findings: [] });
}

function commit(state, options, call) {
  state.commits += 1;
  state.head = `c${state.commits}`;
  state.base = { ...state.files };
  state.version += 1;
  if (options.commitWithoutId) return answer(200, { committed: true, commit: null, conflicts: [], version: state.version });
  return answer(200, { committed: true, commit: { id: state.head, message: call.body.message, createdAt: "2026-12-11T00:00:00Z", fileCount: 3 }, conflicts: [], version: state.version });
}

function putSettings(state, options, body) {
  // A console edit lands between the CLI's read and its write (once per `settingsRaces`).
  if (state.races < (options.settingsRaces ?? 0)) {
    state.races += 1;
    state.settings.pausedFunctions = [...state.settings.pausedFunctions, `console-${state.races}`];
    state.settings.version += 1;
  }
  if (body.expectedVersion !== undefined && body.expectedVersion !== state.settings.version) {
    return answer(409, { code: "FN_CONFLICT", message: "The settings changed since you loaded them; reload and try again." });
  }
  if (body.pausedFunctions) state.settings.pausedFunctions = body.pausedFunctions;
  if (body.secretNames) state.settings.secretNames = body.secretNames;
  if (body.webSocketsEnabled !== undefined) state.settings.webSocketsEnabled = body.webSocketsEnabled;
  state.settings.version += 1;
  return answer(200, state.settings);
}

function createPermission(state, options, body) {
  state.permissionTries += 1;
  if (state.permissionTries <= (options.permissionTaken ?? 0)) return answer(200, { isSuccess: false, errors: { resource: "Resource_Already_Exists" } });
  state.permission = body;
  return answer(200, { isSuccess: true, itemId: "perm-new" });
}

function startDeploy(state, options, body) {
  if (options.deployRefusal) return answer(options.deployRefusal.status, options.deployRefusal.body);
  state.deploys[DEPLOY_ID] = { deployId: DEPLOY_ID, tenantId: PROJECT, kind: "deploy", commitId: body.commitId, buildId: "b1", status: "queued", stage: "queued", createdAt: "x", updatedAt: "x", warnings: [] };
  return answer(202, { deployId: DEPLOY_ID });
}

function pollDeploy(state, options) {
  const record = state.deploys[DEPLOY_ID];
  if (state.busyLeft === undefined) state.busyLeft = options.busyPolls ?? 0;
  if (state.busyLeft > 0) {
    state.busyLeft -= 1;
    return state.busyLeft % 2 ? answer(503, { code: "FN_WAKING", message: "Starting." }, { "retry-after": "0" }) : answer(429, { code: "FN_RATE_LIMITED", message: "Slow down." }, { "retry-after": "0" });
  }
  state.deployPolls += 1;
  if (state.deployPolls === 1) record.status = "running";
  else if (options.deployFails) Object.assign(record, { status: "failed", stage: "done", error: { code: "FN_DEPLOY_BUILD_FAILED", message: "Type check failed in functions/orders.ts.", fix: "Fix the type errors and deploy again." } });
  else Object.assign(record, { status: "succeeded", stage: "done", nodeVersion: "24.1.0", buildLog: "build ok" });
  return answer(200, record);
}

function workspaceFile(state, call) {
  const path = call.query.path;
  if (state.files[path] === undefined) return answer(404, { code: "FN_NOT_FOUND", message: "No such file." });
  return answer(200, { path, hash: sha(state.files[path]), content: state.files[path] });
}

/** The fake OS Function App (/logic/v4/functionapp) + Function service (/api/fn) + the IAM calls, by route. */
function routes(state, options) {
  return {
    [`GET ${OS}/workspace`]: () => answer(200, { baseCommitId: state.head, headCommitId: state.head, version: state.version, behind: false, files: fileView(state), conflicts: [] }),
    [`GET ${OS}/workspace/file`]: (call) => workspaceFile(state, call),
    [`POST ${OS}/workspace/changes`]: (call) => changes(state, options, call),
    [`POST ${OS}/workspace/commit`]: (call) => commit(state, options, call),
    [`GET ${OS}/settings`]: () => answer(200, state.settings),
    [`PUT ${OS}/settings`]: (call) => putSettings(state, options, call.body),
    [`GET ${OS}/config-status`]: () => answer(200, { config: {}, secrets: {} }),
    [`POST ${OS}/live`]: (call) => {
      if (options.liveFails) return answer(400, { code: "FN_BAD_REQUEST", message: "Live record refused." });
      state.live = call.body;
      state.settings.deployedCommitId = call.body.commitId;
      return answer(200, state.settings);
    },
    [`GET ${OS}/functions/orders/access`]: () => answer(200, { resource: ORDERS_RESOURCE, organizationId: "default", registered: true, archived: false, permissionId: "perm-1", rolesWithAccess: [] }),
    "POST /iam/v4/iam/permissions/create": (call) => createPermission(state, options, call.body),
    "POST /iam/v4/iam/permissions": () => answer(200, { data: [{ itemId: "perm-new", resource: state.permission?.resource }] }),
    "DELETE /iam/v4/iam/permissions/perm-new": () => (options.permissionDeleteFails ? answer(500, { message: "boom" }) : answer(200, { isSuccess: true })),
    "POST /iam/v4/iam/roles/assign-permissions": (call) => {
      state.assign = call.body;
      return answer(200, { isSuccess: true });
    },
    "POST /api/fn/manage/deploys": (call) => startDeploy(state, options, call.body),
    [`GET /api/fn/manage/deploys/${DEPLOY_ID}`]: () => pollDeploy(state, options),
    [`GET /api/fn/manage/deploys/${DEPLOY_ID}/lockfile`]: () => ({ status: 200, raw: "{\n  \"lockfileVersion\": 3\n}\n", headers: { "content-type": `${JSON_TYPE}; charset=utf-8` } }),
    "POST /api/fn/manage/playground/action": (call) => answer(202, { requestId: `act-${call.body.functionId}` }),
    "POST /api/fn/manage/playground/schedule": (call) => answer(202, { requestId: `sch-${call.body.functionId}` }),
    "POST /api/fn/manage/pause": noContent,
    "POST /api/fn/manage/resume": noContent,
    "GET /api/fn/manage/status": () => answer(200, { tenantId: PROJECT, state: "running", pods: { desired: 1, ready: 1 }, plan: { plan: "free", maxPods: 1 } }),
    "GET /api/fn/manage/runs": () => answer(200, { runs: [{ requestId: "r1", functionId: "orders", status: "error" }], retentionDays: 7 }),
    "POST /api/fn/manage/events/ev-1/replay": noContent,
    "POST /api/fn/manage/events/ev-2/replay": () => answer(409, { code: "FN_EVENT_NOT_REPLAYABLE", message: "This event's input was not kept.", fix: "Send the work again from its source.", requestId: "q-9" }),
    "GET /api/fn/manage/sdk-types": () => answer(200, { version: "v1", files: { "functions.d.ts": "declare type FnHandler = any;\n", "globals.d.ts": "export {};\n", "../evil.d.ts": "x" } }),
    "POST /api/fn/orders": (call) => answer(200, { ok: true, got: call.body }, { "x-request-id": "req-42", "set-cookie": "session=secret" }),
    "GET /api/fn/manage/stats/daily": () => answer(200, { days: [] }),
    "GET /api/fn/flaky": () => answer(500, { code: "ORDER_STORE_DOWN", message: "The order store did not answer." }),
    "POST /api/fn/needs-token": (call) => (call.headers.authorization ? answer(200, { ok: true }) : answer(401, { code: "FN_NO_TOKEN", message: "This function needs a signed-in caller." })),
    "POST /api/fn/own-login": () => answer(401, { code: "NOT_A_MEMBER", message: "Join the shop first." }),
    "POST /api/fn/private-one": () => answer(403, { code: "FN_FORBIDDEN", message: "Your role cannot call this function.", fix: "Ask for a role that holds fn::private-one::x.", requestId: "req-43" })
  };
}

async function startServer(options = {}) {
  const state = {
    requests: [],
    files: { ...START_FILES },
    base: { ...START_FILES },
    version: 3,
    head: "c1",
    commits: 1,
    deploys: {},
    deployPolls: 0,
    settings: { tenantId: PROJECT, version: 1, config: { REGION: "eu" }, secretNames: [], pausedFunctions: [], deployedCommitId: "c0", previousCommitId: null, webSocketsEnabled: true, workflowStepEnabled: true },
    permissionTries: 0,
    races: 0
  };
  const table = routes(state, options);
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString("utf8");
    const url = new URL(request.url, "http://127.0.0.1");
    let body = text;
    try { body = text ? JSON.parse(text) : undefined; } catch { /* a text body stays text */ }
    const call = { method: request.method, path: url.pathname, body, query: Object.fromEntries(url.searchParams), headers: request.headers };
    state.requests.push(call);
    const handler = table[`${request.method} ${url.pathname}`];
    const result = handler ? handler(call) : answer(404, { code: "FN_NOT_FOUND", message: `unexpected ${request.method} ${url.pathname}` });
    response.statusCode = result.status;
    response.setHeader("connection", "close");
    response.setHeader("content-type", JSON_TYPE);
    for (const [name, value] of Object.entries(result.headers ?? {})) response.setHeader(name, value);
    response.end(result.raw ?? JSON.stringify(result.body));
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  return { state, url: `http://127.0.0.1:${port}`, close: () => new Promise((r) => server.close(r)) };
}

/** Runs `blocks logic function <args>` against a server, as the test project. */
function fn(where, ...args) {
  return run(["logic", "function", ...args, ...ctx(where.url)], { cwd: where.cwd, env: testEnv(where.configDir) });
}

async function setup(options) {
  const { cwd, configDir } = await makeWorkspace();
  const server = await startServer(options);
  await writeProjectAuth(configDir, server.url);
  return { cwd, configDir, server, url: server.url };
}

const errorOf = (result) => JSON.parse(result.stderr);
const appFile = (where, path) => join(where.cwd, APP_DIR, path);

test("pull writes the draft and a sync record; push sends only what changed and commits", async () => {
  const where = await setup();
  const { server } = where;
  try {
    const pulled = await fn(where, "pull");
    assert.equal(pulled.status, 0, pulled.stderr);
    assert.equal(await readFile(appFile(where, ORDERS_FILE), "utf8"), START_FILES[ORDERS_FILE]);
    const sync = JSON.parse(await readFile(appFile(where, ".blocks-sync.json"), "utf8"));
    assert.equal(sync.project, PROJECT);
    assert.equal(sync.files[LIB_FILE], sha(START_FILES[LIB_FILE]));

    // OS calls use the root key with the project token.
    const osCall = server.state.requests.find((r) => r.path === `${OS}/workspace`);
    assert.equal(osCall.headers["x-blocks-key"], ROOT_TENANT);
    assert.equal(osCall.headers.authorization, PROJECT_BEARER);

    await writeFile(appFile(where, LIB_FILE), "export const x = 2;\n");
    await mkdir(appFile(where, "functions/billing"), { recursive: true });
    await writeFile(appFile(where, "functions/billing/invoice.ts"), "export default (async () => 1) satisfies FnHandler;\n");
    await writeFile(appFile(where, "README.md"), "not a workspace file\n");
    await rm(appFile(where, ORDERS_SETTINGS));

    const dry = await fn(where, "push", "--dry-run");
    assert.equal(dry.status, 0, dry.stderr);
    const plan = JSON.parse(dry.stdout);
    assert.deepEqual(plan.put, ["functions/billing/invoice.ts", LIB_FILE]);
    assert.deepEqual(plan.delete, [ORDERS_SETTINGS]);
    assert.deepEqual(plan.ignored, ["README.md"]);
    assert.equal(server.state.requests.filter((r) => r.path.endsWith(CHANGES_PATH)).length, 0, "dry run sends nothing");

    const pushed = await fn(where, "push", "--commit", "--message", "billing", "--yes");
    assert.equal(pushed.status, 0, pushed.stderr);
    const out = JSON.parse(pushed.stdout);
    assert.equal(out.pushed, true);
    assert.equal(out.commit.id, "c2");
    assert.equal(server.state.requests.find((r) => r.path.endsWith(CHANGES_PATH)).body.expectedVersion, 3);
    assert.equal(server.state.files[LIB_FILE], "export const x = 2;\n");
    assert.equal(server.state.files[ORDERS_SETTINGS], undefined);
    assert.equal(server.state.requests.find((r) => r.path.endsWith("/workspace/commit")).body.message, "billing");

    const again = await fn(where, "push", "--yes");
    assert.equal(again.status, 0, again.stderr);
    assert.equal(JSON.parse(again.stdout).pushed, false, "nothing differs after a push");
  } finally {
    await server.close();
  }
});

test("push refuses a file changed on the server and here since the pull, and a file over 512 KiB", async () => {
  const where = await setup();
  const { server } = where;
  try {
    assert.equal((await fn(where, "pull")).status, 0);
    server.state.files[LIB_FILE] = LIB_THEIRS;
    await writeFile(appFile(where, LIB_FILE), LIB_MINE);
    const refused = await fn(where, "push", "--yes");
    assert.equal(refused.status, 1);
    assert.equal(errorOf(refused).code, "FN_CONFLICT");
    assert.deepEqual(errorOf(refused).errors.conflicts, [LIB_FILE]);
    assert.equal(server.state.files[LIB_FILE], LIB_THEIRS, "nothing overwritten");

    await writeFile(appFile(where, "lib/big.ts"), `export const s = "${"a".repeat(530_000)}";\n`);
    const big = await fn(where, "push", "--force", "--yes");
    assert.equal(big.status, 1);
    assert.equal(errorOf(big).code, "FN_TOO_LARGE");
    assert.equal(server.state.requests.filter((r) => r.path.endsWith(CHANGES_PATH)).length, 0);
  } finally {
    await server.close();
  }
});

test("a push that fails mid-way names what was applied", async () => {
  const where = await setup({ failChangesAfter: 1 });
  try {
    assert.equal((await fn(where, "pull")).status, 0);
    // 2.5 MB in five files of 500 KB: two batches (2 MiB cap).
    for (let i = 0; i < 5; i += 1) await writeFile(appFile(where, `lib/part${i}.ts`), `export const p = "${"b".repeat(500_000)}";\n`);
    const result = await fn(where, "push", "--yes");
    assert.equal(result.status, 1);
    const error = errorOf(result);
    assert.equal(error.code, "FN_UNAVAILABLE");
    assert.match(error.message, /Push stopped after 4 of 5/);
    assert.equal(error.errors.applied.length, 4);
    assert.deepEqual(error.errors.notApplied, ["lib/part4.ts"]);
  } finally {
    await where.server.close();
  }
});

test("create makes a Private function with its IAM permission (a taken name picks a new suffix)", async () => {
  const where = await setup({ permissionTaken: 1 });
  const { state } = where.server;
  try {
    const result = await fn(where, "create", "ship-quote", "--folder", "shop", "--route", "POST /quotes", "--yes");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(state.permissionTries, 2);
    assert.match(state.permission.resource, /^fn::ship-quote::[a-z0-9]{8}$/);
    assert.equal(state.permission.resourceGroup, "fn");
    const settings = JSON.parse(state.files[".blocks/functions/ship-quote.json"]);
    assert.deepEqual(settings, { visibility: "private", triggers: ["http"], routes: [{ method: "POST", path: "/quotes" }], access: { resource: state.permission.resource } });
    // A default-exported function: `const x = ...; export default x;` is refused by the API's firewall.
    assert.match(state.files["functions/shop/ship-quote.ts"], /export default async function \(input: unknown, ctx: FnContext\)/);
    assert.doesNotMatch(state.files["functions/shop/ship-quote.ts"], /\b(?:const|let)\s+(\w+)[\s\S]*export\s+default\s+\1\b/);

    assert.equal(errorOf(await fn(where, "create", "ship-quote", VISIBILITY_FLAG, "public", "--yes")).code, "FN_CONFLICT");
    assert.equal(errorOf(await fn(where, "create", "Ship_Quote", "--yes")).code, "FN_BAD_REQUEST");
  } finally {
    await where.server.close();
  }
});

test("set --visibility accepts signed-in and restricted (stored as private); a bad value is refused", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    const signedIn = await fn(where, "set", "orders", VISIBILITY_FLAG, "signed-in", "--yes");
    assert.equal(signedIn.status, 0, signedIn.stderr);
    const settings = JSON.parse(state.files[ORDERS_SETTINGS]);
    assert.equal(settings.visibility, "signed-in");
    assert.equal(settings.access.resource, ORDERS_RESOURCE, "kept");
    const restricted = await fn(where, "set", "orders", VISIBILITY_FLAG, "restricted", "--yes");
    assert.equal(restricted.status, 0, restricted.stderr);
    assert.equal(JSON.parse(state.files[ORDERS_SETTINGS]).visibility, "private");
    assert.notEqual((await fn(where, "set", "orders", VISIBILITY_FLAG, "friends", "--yes")).status, 0);
  } finally {
    await where.server.close();
  }
});

test("set merges flags into the settings file; access grant gives a role the function's permission", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    const set = await fn(where, "set", "orders", "--triggers", "http,action", "--actions", "orders.created", "--rate-limit", "120", "--yes");
    assert.equal(set.status, 0, set.stderr);
    const settings = JSON.parse(state.files[ORDERS_SETTINGS]);
    assert.deepEqual(settings.triggers, ["http", "action"]);
    assert.equal(settings.rateLimitPerMinute, 120);
    assert.equal(settings.access.resource, ORDERS_RESOURCE, "kept");

    const grant = await fn(where, "access", "grant", "orders", "--role", "sales", "--yes");
    assert.equal(grant.status, 0, grant.stderr);
    assert.deepEqual(state.assign, { slug: "sales", addPermissions: ["perm-1"] });
  } finally {
    await where.server.close();
  }
});

test("deploy commits the draft, waits for the build, then records the live commit with the lockfile", async () => {
  const where = await setup();
  const { state } = where.server;
  state.files[LIB_FILE] = "export const x = 3;\n";
  try {
    const result = await fn(where, "deploy", "--message", "v2", INTERVAL_FLAG, "200", "--yes");
    assert.equal(result.status, 0, result.stderr);
    const out = JSON.parse(result.stdout);
    assert.equal(out.status, "succeeded");
    assert.equal(out.recordedInOs, true);
    assert.equal(out.commitId, "c2");
    const start = state.requests.find((r) => r.path === "/api/fn/manage/deploys");
    assert.deepEqual(start.body, { commitId: "c2" });
    // The user API, as the console calls it: the root key and the project's impersonated token.
    assert.equal(start.headers["x-blocks-key"], ROOT_TENANT);
    assert.equal(start.headers.authorization, PROJECT_BEARER);
    assert.deepEqual(state.live, { deployId: DEPLOY_ID, kind: "deploy", commitId: "c2", lockfile: "{\n  \"lockfileVersion\": 3\n}\n" });
  } finally {
    await where.server.close();
  }
});

test("deploy wait keeps polling through 503 and 429 answers (the deploy goes on) and still records the result", async () => {
  const where = await setup({ busyPolls: 3 });
  try {
    const result = await fn(where, "deploy", INTERVAL_FLAG, "200", "--yes");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).status, "succeeded");
    assert.ok(where.server.state.requests.filter((r) => r.path === `/api/fn/manage/deploys/${DEPLOY_ID}`).length >= 5);
  } finally {
    await where.server.close();
  }
});

test("deploy wait gives up only at its own timeout, and says the last answer", async () => {
  const where = await setup({ busyPolls: 1000 });
  try {
    const result = await fn(where, "deploys", "wait", DEPLOY_ID, "--timeout", "10", INTERVAL_FLAG, "200");
    assert.equal(result.status, 1);
    const error = errorOf(result);
    assert.equal(error.error?.code ?? error.code, "FN_DEPLOY_WAIT_TIMEOUT");
  } finally {
    await where.server.close();
  }
});

test("a failed live record after a good deploy is a warning with a hint: exit 0", async () => {
  const where = await setup({ liveFails: true });
  try {
    const result = await fn(where, "deploy", INTERVAL_FLAG, "200", "--yes");
    assert.equal(result.status, 0, result.stderr);
    assert.equal(JSON.parse(result.stdout).recordedInOs, false);
    assert.match(result.stderr, /deploys wait d0123456789abcdef0123/);
  } finally {
    await where.server.close();
  }
});

test("create removes the IAM permission it made when writing the draft fails; a failed removal is reported", async () => {
  const where = await setup({ changesRefused: true });
  try {
    const result = await fn(where, "create", "quote", "--yes");
    assert.equal(result.status, 1);
    assert.ok(where.server.state.requests.some((r) => r.method === "DELETE" && r.path === "/iam/v4/iam/permissions/perm-new"));
  } finally {
    await where.server.close();
  }
  const stuck = await setup({ changesRefused: true, permissionDeleteFails: true });
  try {
    const result = await fn(stuck, "create", "quote", "--yes");
    assert.equal(result.status, 1);
    assert.match(result.stderr, /permission fn::quote::\w+ could not be removed/);
  } finally {
    await stuck.server.close();
  }
});

test("deploy refusals come back as plain FN_* codes", async () => {
  const active = { deployId: "d999", kind: "deploy", status: "running", stage: "building", createdAt: "x" };
  const busy = await setup({ deployRefusal: { status: 409, body: { code: "FN_DEPLOY_IN_PROGRESS", message: "A deploy is running.", fix: "Wait.", requestId: "q1", activeDeploy: active } } });
  try {
    const result = await fn(busy, "deploy", "--commit", "c1", "--yes");
    assert.equal(result.status, 1);
    const error = errorOf(result);
    assert.equal(error.code, "FN_DEPLOY_IN_PROGRESS");
    assert.match(error.nextStep, /deploys wait d999/);
    assert.equal(error.errors.activeDeploy.deployId, "d999");
  } finally {
    await busy.server.close();
  }

  const limited = await setup({ deployRefusal: { status: 429, body: { code: "FN_DEPLOY_RATE_LIMIT", message: "20 builds in the last hour.", fix: "", requestId: "q2" } } });
  try {
    const error = errorOf(await fn(limited, "deploy", "--commit", "c1", "--yes"));
    assert.equal(error.code, "FN_DEPLOY_RATE_LIMIT");
    assert.match(error.nextStep, /builds for this hour/);
  } finally {
    await limited.server.close();
  }

  const failing = await setup({ deployFails: true });
  try {
    const result = await fn(failing, "deploy", "--commit", "c1", INTERVAL_FLAG, "200", "--yes");
    assert.equal(result.status, 1);
    assert.equal(errorOf(result).code, "FN_DEPLOY_BUILD_FAILED");
    assert.equal(failing.server.state.live, undefined, "a failed deploy is never recorded");
  } finally {
    await failing.server.close();
  }
});

test("invoke prints the function's answer without cookies; a refusal exits 1 with its code", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    const ok = await fn(where, "invoke", "orders", "--data", "{\"id\":42}", "--query", "a=1", "--header", "x-trace=t");
    assert.equal(ok.status, 0, ok.stderr);
    const result = JSON.parse(ok.stdout);
    assert.equal(result.status, 200);
    assert.equal(result.requestId, "req-42");
    assert.deepEqual(result.body, { ok: true, got: { id: 42 } });
    assert.equal(result.headers["set-cookie"], undefined);
    const call = state.requests.find((r) => r.path === "/api/fn/orders");
    assert.equal(call.headers["x-blocks-key"], PROJECT);
    assert.equal(call.headers["x-trace"], "t");
    assert.equal(call.query.a, "1");

    const refused = await fn(where, "invoke", "private-one", AS_IMPERSONATED);
    assert.equal(refused.status, 1);
    assert.equal(errorOf(refused).code, "FN_FORBIDDEN");
    assert.match(errorOf(refused).nextStep, /runs get req-43/);

    assert.equal(errorOf(await fn(where, "invoke", "orders", "--header", "Authorization=x")).code, "FN_BAD_REQUEST");
  } finally {
    await where.server.close();
  }
});

test("invoke sends no token by default; only --as-impersonated sends the operator's token, with a warning", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    // Default: no token, no warning; a Private function says so and the error points to the opt-in.
    const plain = await fn(where, "invoke", "orders");
    assert.equal(plain.status, 0, plain.stderr);
    assert.equal(state.requests.at(-1).headers.authorization, undefined);
    assert.doesNotMatch(plain.stderr, /impersonated project token/);
    const noToken = await fn(where, "invoke", NEEDS_TOKEN);
    assert.equal(noToken.status, 1);
    assert.equal(errorOf(noToken).code, "FN_NO_TOKEN");
    assert.match(errorOf(noToken).nextStep, /--as-impersonated/);
    assert.equal(state.requests.filter((r) => r.path === `/api/fn/${NEEDS_TOKEN}`).length, 1, "a missing token is never fetched and sent on a retry");

    // --anonymous stays accepted and is the same as the default.
    assert.equal((await fn(where, "invoke", "orders", "--anonymous")).status, 0);
    assert.equal(state.requests.at(-1).headers.authorization, undefined);

    // Opt-in: the token goes out and the warning names the risk.
    const opted = await fn(where, "invoke", NEEDS_TOKEN, AS_IMPERSONATED);
    assert.equal(opted.status, 0, opted.stderr);
    assert.equal(state.requests.at(-1).headers.authorization, PROJECT_BEARER);
    assert.match(JSON.parse(opted.stdout).warning, /allowImpersonatedToken/);
    // Without --json the warning is printed on stderr.
    const human = await run(["logic", "function", "invoke", NEEDS_TOKEN, AS_IMPERSONATED, ...ctx(where.url).filter((arg) => arg !== "--json")], { cwd: where.cwd, env: testEnv(where.configDir) });
    assert.equal(human.status, 0, human.stderr);
    assert.match(human.stderr, /impersonated project token/);

    assert.equal(errorOf(await fn(where, "invoke", "orders", "--anonymous", AS_IMPERSONATED)).code, "FN_BAD_REQUEST");
  } finally {
    await where.server.close();
  }
});

test("invoke never sends a function's own 500 or 401 twice (its code would run again); --daily stats send UTC days", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    assert.equal(errorOf(await fn(where, "invoke", "flaky", "--method", "GET")).code, "ORDER_STORE_DOWN");
    assert.equal(state.requests.filter((r) => r.path === "/api/fn/flaky").length, 1);
    assert.equal(errorOf(await fn(where, "invoke", "own-login", AS_IMPERSONATED)).code, "NOT_A_MEMBER");
    assert.equal(state.requests.filter((r) => r.path === "/api/fn/own-login").length, 1);

    const daily = await fn(where, "stats", "--daily", "--from", "2026-12-01T10:00:00Z", "--to", "2026-12-03");
    assert.equal(daily.status, 0, daily.stderr);
    assert.deepEqual(state.requests.at(-1).query, { from: "2026-12-01", to: "2026-12-03" });
  } finally {
    await where.server.close();
  }
});

test("pause one function edits pausedFunctions; --all pauses the app; events and runs map to the service", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    assert.equal((await fn(where, "pause", "orders", "--yes")).status, 0);
    assert.deepEqual(state.settings.pausedFunctions, ["orders"]);
    assert.equal((await fn(where, "pause", "--all", "--yes")).status, 0);
    assert.ok(state.requests.some((r) => r.path === "/api/fn/manage/pause"));
    assert.equal(errorOf(await fn(where, "resume", "--yes")).code, "missing_argument");

    const runs = await fn(where, "runs", "list", "--function", "orders", "--status", "error", "--limit", "5");
    assert.equal(runs.status, 0, runs.stderr);
    assert.deepEqual(state.requests.at(-1).query, { functionId: "orders", status: "error", limit: "5" });

    assert.equal((await fn(where, "events", "replay", "ev-1", "--yes")).status, 0);
    const error = errorOf(await fn(where, "events", "replay", "ev-2", "--yes"));
    assert.equal(error.code, "FN_EVENT_NOT_REPLAYABLE");
    assert.equal(error.nextStep, "Send the work again from its source.");
    assert.equal(error.errors.requestId, "q-9");
  } finally {
    await where.server.close();
  }
});

test("types writes only .d.ts files inside the folder; a secret-looking config key is refused", async () => {
  const where = await setup();
  try {
    const types = await fn(where, "types");
    assert.equal(types.status, 0, types.stderr);
    const written = JSON.parse(types.stdout).written.map((path) => path.split(/[\\/]/).pop()).sort((a, b) => a.localeCompare(b));
    assert.deepEqual(written, ["evil.d.ts", "functions.d.ts", "globals.d.ts"]);
    assert.match(await readFile(appFile(where, ".blocks-types/functions.d.ts"), "utf8"), /FnHandler/);

    const secret = await fn(where, "config", "set", "API_TOKEN", "abc", "--yes");
    assert.equal(secret.status, 1);
    assert.match(errorOf(secret).nextStep, /secrets allow/);
  } finally {
    await where.server.close();
  }
});

test("a network failure is a network_error, and unknown flags fail under strict mode", async () => {
  const where = await setup();
  await where.server.close();
  const result = await fn(where, "status");
  assert.equal(result.status, 1);
  assert.equal(errorOf(result).code, "network_error");
  assert.equal(errorOf(await fn(where, "files", "--bogus", "1")).code, "unknown_flag");
});

test("push without a sync record refuses to overwrite server files (FN_NO_SYNC_BASE); --force overwrites and lists them", async () => {
  const where = await setup();
  const { server } = where;
  try {
    await mkdir(appFile(where, "lib"), { recursive: true });
    await writeFile(appFile(where, LIB_FILE), LIB_MINE);
    await writeFile(appFile(where, "lib/new.ts"), NEW_LIB_TEXT);
    const refused = await fn(where, "push", "--yes");
    assert.equal(refused.status, 1);
    const error = errorOf(refused);
    assert.equal(error.code, "FN_NO_SYNC_BASE");
    assert.deepEqual(error.errors.overwrites, [LIB_FILE]);
    assert.match(error.nextStep, /pull --dir/);
    assert.match(error.nextStep, /--force/);
    assert.equal(server.state.requests.filter((r) => r.path.endsWith(CHANGES_PATH)).length, 0, "nothing sent");
    assert.equal(server.state.files[LIB_FILE], START_FILES[LIB_FILE]);

    const forced = await fn(where, "push", "--force", "--yes");
    assert.equal(forced.status, 0, forced.stderr);
    assert.deepEqual(JSON.parse(forced.stdout).overwrites, [LIB_FILE]);
    assert.equal(server.state.files[LIB_FILE], LIB_MINE);
  } finally {
    await server.close();
  }
});

test("push without a sync record that only adds new files is not refused", async () => {
  const where = await setup();
  try {
    await mkdir(appFile(where, "lib"), { recursive: true });
    await writeFile(appFile(where, "lib/new.ts"), NEW_LIB_TEXT);
    const pushed = await fn(where, "push", "--yes");
    assert.equal(pushed.status, 0, pushed.stderr);
    assert.equal(where.server.state.files["lib/new.ts"], NEW_LIB_TEXT);
    assert.equal(where.server.state.files[LIB_FILE], START_FILES[LIB_FILE]);
  } finally {
    await where.server.close();
  }
});

test("pause and secrets allow send the settings version: a concurrent console edit is kept, not overwritten", async () => {
  const where = await setup({ settingsRaces: 1 });
  const { state } = where.server;
  try {
    const paused = await fn(where, "pause", "orders", "--yes");
    assert.equal(paused.status, 0, paused.stderr);
    assert.deepEqual(state.settings.pausedFunctions, ["console-1", "orders"]);
    const puts = state.requests.filter((r) => r.method === "PUT" && r.path === `${OS}/settings`);
    assert.equal(puts.length, 2, "the stale write was refused, then made again on a fresh read");
    assert.equal(puts[0].body.expectedVersion, 1);
    assert.equal(puts[1].body.expectedVersion, 2);

    const allowed = await fn(where, "secrets", "allow", "STRIPE_KEY", "--yes");
    assert.equal(allowed.status, 0, allowed.stderr);
    assert.deepEqual(state.settings.secretNames, ["STRIPE_KEY"]);
    assert.equal(state.requests.filter((r) => r.method === "PUT" && r.path === `${OS}/settings`).at(-1).body.expectedVersion, 3);
  } finally {
    await where.server.close();
  }
});

test("a settings list change still refused after 3 tries exits with FN_CONFLICT and writes nothing", async () => {
  const where = await setup({ settingsRaces: 3 });
  const { state } = where.server;
  try {
    const refused = await fn(where, "pause", "orders", "--yes");
    assert.equal(refused.status, 1);
    assert.equal(errorOf(refused).code, "FN_CONFLICT");
    assert.ok(!state.settings.pausedFunctions.includes("orders"));
  } finally {
    await where.server.close();
  }
});

test("send-action and run-schedule go to the Function service playground with the root key and the project token", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    const sent = await fn(where, "send-action", "orders", "--action", "order.created", "--payload", "{\"id\":1}", "--yes");
    assert.equal(sent.status, 0, sent.stderr);
    assert.equal(JSON.parse(sent.stdout).requestId, "act-orders");
    const action = state.requests.find((r) => r.path === "/api/fn/manage/playground/action");
    assert.deepEqual(action.body, { functionId: "orders", action: "order.created", payload: "{\"id\":1}" });
    assert.equal(action.headers["x-blocks-key"], ROOT_TENANT);
    assert.equal(action.headers.authorization, PROJECT_BEARER);

    const ran = await fn(where, "run-schedule", "orders", "--index", "1", "--yes");
    assert.equal(ran.status, 0, ran.stderr);
    assert.equal(JSON.parse(ran.stdout).requestId, "sch-orders");
    assert.deepEqual(state.requests.find((r) => r.path === "/api/fn/manage/playground/schedule").body, { functionId: "orders", index: 1 });
    assert.equal(state.requests.filter((r) => r.path.startsWith(`${OS}/playground`)).length, 0, "nothing goes to OS");
  } finally {
    await where.server.close();
  }
});

test("push never brings back a file deleted on the server; an edited one is a conflict", async () => {
  const where = await setup();
  const { state } = where.server;
  try {
    assert.equal((await fn(where, "pull")).status, 0);
    delete state.files[LIB_FILE];
    const plan = JSON.parse((await fn(where, "push", "--dry-run")).stdout);
    assert.deepEqual(plan.put, []);
    assert.deepEqual(plan.deletedOnServer, [LIB_FILE]);
    const pushed = await fn(where, "push", "--yes");
    assert.equal(pushed.status, 0, pushed.stderr);
    assert.equal(state.files[LIB_FILE], undefined, "not created again");

    await writeFile(appFile(where, LIB_FILE), LIB_MINE);
    const refused = await fn(where, "push", "--yes");
    assert.equal(refused.status, 1);
    assert.equal(errorOf(refused).code, "FN_CONFLICT");
    assert.deepEqual(errorOf(refused).errors.conflicts, [LIB_FILE]);
    assert.equal(state.files[LIB_FILE], undefined);
  } finally {
    await where.server.close();
  }
});

test("pull keeps a file made here that the server also got; after a merge by hand push sends it", async () => {
  const where = await setup();
  const { state } = where.server;
  const NEW_FILE = "lib/util.ts";
  try {
    assert.equal((await fn(where, "pull")).status, 0);
    await writeFile(appFile(where, NEW_FILE), MINE_TEXT);
    state.files[NEW_FILE] = "export const theirs = 1;\n";
    state.files[LIB_FILE] = LIB_THEIRS;
    await writeFile(appFile(where, LIB_FILE), LIB_MINE);

    const pulled = await fn(where, "pull");
    assert.equal(pulled.status, 0, pulled.stderr);
    assert.deepEqual(JSON.parse(pulled.stdout).keptLocalEdits.sort(), [LIB_FILE, NEW_FILE].sort());
    assert.equal(await readFile(appFile(where, NEW_FILE), "utf8"), MINE_TEXT, "local work not overwritten");

    // Merged by hand: push now sends both, with no FN_CONFLICT loop.
    await writeFile(appFile(where, LIB_FILE), "export const x = 'merged';\n");
    const pushed = await fn(where, "push", "--yes");
    assert.equal(pushed.status, 0, pushed.stderr);
    assert.equal(state.files[LIB_FILE], "export const x = 'merged';\n");
    assert.equal(state.files[NEW_FILE], MINE_TEXT);
  } finally {
    await where.server.close();
  }
});

test("pull of an empty draft into a new folder writes the sync record", async () => {
  const where = await setup();
  where.server.state.files = {};
  try {
    const pulled = await fn(where, "pull", "--dir", "fresh/app");
    assert.equal(pulled.status, 0, pulled.stderr);
    const sync = JSON.parse(await readFile(join(where.cwd, "fresh/app/.blocks-sync.json"), "utf8"));
    assert.deepEqual(sync.files, {});
  } finally {
    await where.server.close();
  }
});

test("set --visibility restricted removes the IAM permission it made when writing the draft fails", async () => {
  const where = await setup({ changesRefused: true });
  where.server.state.files[ORDERS_SETTINGS] = "{\n  \"visibility\": \"public\",\n  \"triggers\": [\"http\"]\n}\n";
  try {
    const result = await fn(where, "set", "orders", VISIBILITY_FLAG, "restricted", "--yes");
    assert.equal(result.status, 1);
    assert.ok(where.server.state.permission, "a permission was made");
    assert.ok(where.server.state.requests.some((r) => r.method === "DELETE" && r.path === "/iam/v4/iam/permissions/perm-new"), "and removed again");
  } finally {
    await where.server.close();
  }
});

test("deploy stops when the commit answer names no commit id (never deploys the older head)", async () => {
  const where = await setup({ commitWithoutId: true });
  const { state } = where.server;
  state.files[LIB_FILE] = "export const x = 3;\n";
  try {
    const result = await fn(where, "deploy", "--yes");
    assert.equal(result.status, 1);
    assert.equal(errorOf(result).code, "function_request_failed");
    assert.equal(state.requests.filter((r) => r.path === "/api/fn/manage/deploys").length, 0, "no deploy started");
  } finally {
    await where.server.close();
  }
});

test("Function-service calls go to the functions host (console), OS calls to the API host", async () => {
  const where = await setup();
  const fnHost = await startServer();
  try {
    const env = { ...testEnv(where.configDir), BLOCKS_CLI_FUNCTIONS_URL: fnHost.url };
    const status = await run(["logic", "function", "status", ...ctx(where.url)], { cwd: where.cwd, env });
    assert.equal(status.status, 0, status.stderr);
    const manage = fnHost.state.requests.find((r) => r.path === "/api/fn/manage/status");
    assert.ok(manage, "status reached the functions host");
    assert.equal(manage.headers["x-blocks-key"], ROOT_TENANT);
    assert.equal(manage.headers.authorization, PROJECT_BEARER);
    assert.equal(where.server.state.requests.filter((r) => r.path.startsWith("/api/fn")).length, 0, "nothing under /api/fn on the API host");
    assert.ok(where.server.state.requests.some((r) => r.path === `${OS}/settings`), "the OS part stays on the API host");

    const url = await run(["logic", "function", "url", "orders", ...ctx(where.url)], { cwd: where.cwd, env });
    assert.equal(url.status, 0, url.stderr);
    assert.equal(JSON.parse(url.stdout).url, `${fnHost.url}/api/fn/orders`);
  } finally {
    await fnHost.close();
    await where.server.close();
  }
});

test("without an override the functions host is the instance console host, not the API gateway", async () => {
  const { functionsBaseUrl } = await import("../dist/lib/api.js");
  const saved = process.env.BLOCKS_CLI_FUNCTIONS_URL;
  delete process.env.BLOCKS_CLI_FUNCTIONS_URL;
  try {
    assert.equal(functionsBaseUrl("https://os.seliseblocks.com"), "https://os.seliseblocks.com");
    assert.equal(functionsBaseUrl("https://os.seliseblocks.com", "http://127.0.0.1:1"), "http://127.0.0.1:1");
    process.env.BLOCKS_CLI_FUNCTIONS_URL = "https://fn.example.test";
    assert.equal(functionsBaseUrl("https://os.seliseblocks.com", "http://127.0.0.1:1"), "https://fn.example.test");
  } finally {
    if (saved === undefined) delete process.env.BLOCKS_CLI_FUNCTIONS_URL;
    else process.env.BLOCKS_CLI_FUNCTIONS_URL = saved;
  }
});

test("a firewall 403 on push is FN_FIREWALL_REFUSED and names the files of the refused shape", async () => {
  const where = await setup({ firewall: true });
  try {
    assert.equal((await fn(where, "pull")).status, 0);
    await writeFile(appFile(where, ORDERS_FILE), "const orders: FnHandler = async () => ({ ok: 2 });\nexport default orders;\n");
    const refused = await fn(where, "push", "--yes");
    assert.notEqual(refused.status, 0);
    const error = errorOf(refused);
    assert.equal(error.code, "FN_FIREWALL_REFUSED");
    assert.deepEqual(error.errors.suspects, [ORDERS_FILE]);
    assert.equal(error.errors.status, 403);
    assert.match(error.nextStep, /export default async function/);

    await writeFile(appFile(where, ORDERS_FILE), "export default async function (_input: unknown, ctx: FnContext) {\n  const ok = 2;\n  return { ok };\n}\n");
    const pushed = await fn(where, "push", "--yes");
    assert.equal(pushed.status, 0, pushed.stderr);
  } finally {
    await where.server.close();
  }
});
