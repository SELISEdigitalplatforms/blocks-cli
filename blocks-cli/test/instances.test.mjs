import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";

// Named instances (#91): every command runs the built CLI in a child process with an isolated home and config
// directory and a stubbed fetch (the stub answers only the routes a test lists and refuses everything else), so no
// test can reach a real host or the real profile.

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");
const tempDirs = [];
test.after(() => Promise.all(tempDirs.map((dir) => rm(dir, { force: true, recursive: true }))));

const ROOT = "d7e5554c758541db8a18694b64ef423d";
const ACME_KEY = "9f1c0000000000000000000000000acme";
const ACME_CLIENT = "acme-cli-client";

const STUB = `
import { appendFileSync, readFileSync } from "node:fs";
const routes = JSON.parse(readFileSync(process.env.BLOCKS_TEST_ROUTES, "utf8"));
globalThis.fetch = async (input, init = {}) => {
  const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
  const headers = Object.fromEntries(new Headers(init.headers ?? {}).entries());
  appendFileSync(process.env.BLOCKS_TEST_LOG, JSON.stringify({ url, method: init.method ?? "GET", headers, credentials: init.credentials, redirect: init.redirect, body: typeof init.body === "string" ? init.body : init.body ? String(init.body) : undefined }) + "\\n");
  const bare = url.split("?")[0];
  const route = routes[url] ?? routes[bare] ?? routes[(init.method ?? "GET") + " " + bare];
  if (!route) throw new TypeError("fetch failed (test stub: no route for " + url + ")");
  const body = route.repeat ? route.body.repeat(route.repeat) : typeof route.body === "string" ? route.body : JSON.stringify(route.body ?? {});
  return new Response(route.status === 204 ? null : body, { status: route.status ?? 200, headers: route.headers ?? { "content-type": "application/json" } });
};
`;

function fakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  return `${header}.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.`;
}

async function setup() {
  const base = await mkdtemp(join(tmpdir(), "blocks-instances-"));
  tempDirs.push(base);
  const ctx = {
    base,
    configDir: join(base, "config"),
    cwd: join(base, "home", "work"),
    home: join(base, "home"),
    log: join(base, "requests.jsonl"),
    routesFile: join(base, "routes.json"),
    stub: join(base, "stub.mjs")
  };
  await mkdir(ctx.configDir, { recursive: true });
  await mkdir(ctx.cwd, { recursive: true });
  await writeFile(ctx.stub, STUB);
  await writeFile(ctx.log, "");
  await setRoutes(ctx, {});
  return ctx;
}

async function setRoutes(ctx, routes) {
  await writeFile(ctx.routesFile, JSON.stringify(routes));
}

function run(ctx, args, { cwd = ctx.cwd, env = {}, input } = {}) {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, ["--import", pathToFileURL(ctx.stub).href, bin, ...args], {
      cwd,
      env: {
        PATH: process.env.PATH,
        HOME: ctx.home,
        XDG_CONFIG_HOME: join(ctx.home, ".config"),
        BLOCKS_CONFIG_DIR: ctx.configDir,
        BLOCKS_NO_UPDATE_CHECK: "1",
        BLOCKS_OPEN_BROWSER: "0",
        BLOCKS_SECRET_STORE: "file",
        BLOCKS_STRICT_FLAGS: "1",
        BLOCKS_TEST_LOG: ctx.log,
        BLOCKS_TEST_ROUTES: ctx.routesFile,
        ...env
      },
      stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"]
    });
    if (input !== undefined) child.stdin.end(input);
    const stdout = [];
    const stderr = [];
    const timer = setTimeout(() => child.kill("SIGTERM"), 30_000);
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("close", (status) => {
      clearTimeout(timer);
      resolveRun({ status, stderr: Buffer.concat(stderr).toString("utf8"), stdout: Buffer.concat(stdout).toString("utf8") });
    });
  });
}

async function requests(ctx) {
  return (await readFile(ctx.log, "utf8")).split("\n").filter(Boolean).map((line) => JSON.parse(line));
}

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));
const errorOf = (result) => JSON.parse(result.stderr.slice(result.stderr.indexOf("{")));

function blocksJson(overrides = {}) {
  return {
    schemaVersion: 1,
    name: "Acme Blocks",
    serviceVersion: "v4",
    platformVersion: "2026.12.0",
    apiBaseUrl: "https://api.acme.test",
    apiRouting: "gateway",
    iamBaseUrl: "https://iam.acme.test",
    osBaseUrl: "https://os.acme.test",
    rootTenantId: ACME_KEY,
    oidcDiscoveryUrl: `https://iam.acme.test/${ACME_KEY}/.well-known/openid-configuration`,
    clients: { cli: ACME_CLIENT, console: "console-client", localization: null },
    ...overrides
  };
}

function iamDiscovery(iam = "https://iam.acme.test", key = ACME_KEY) {
  return {
    [`${iam}/${key}/.well-known/openid-configuration`]: {
      body: { issuer: `${iam}/${key}`, device_authorization_endpoint: `${iam}/api/oidc/device_authorization` }
    }
  };
}

const acmeRoutes = (document = blocksJson()) => ({
  "https://os.acme.test/.well-known/blocks.json": { body: document },
  ...iamDiscovery()
});

async function addAcme(ctx, extra = []) {
  await setRoutes(ctx, acmeRoutes());
  const result = await run(ctx, ["instance", "add", "https://os.acme.test", "--yes", "--json", ...extra]);
  assert.equal(result.status, 0, result.stderr);
  return result;
}

async function writeTokens(ctx, accounts) {
  await writeFile(join(ctx.configDir, "tokens.json"), `${JSON.stringify({ accounts }, null, 2)}\n`);
}

function accountToken(tenant) {
  return {
    account: {
      accessToken: fakeJwt({ exp: Math.floor(Date.now() / 1000) + 3600, tenant_id: tenant }),
      accountTenant: tenant,
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      refreshToken: `refresh-${tenant}`
    }
  };
}

test("H1: with no config file the built-in selise-cloud instance is active with the compiled values", async () => {
  const ctx = await setup();
  const result = await run(ctx, ["instance", "list", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const listed = JSON.parse(result.stdout);
  assert.equal(listed.activeInstance, "selise-cloud");
  assert.equal(listed.instances.length, 1);
  assert.deepEqual(
    (({ name, apiBaseUrl, apiKey, iamBaseUrl, osBaseUrl, clientId, active, source }) => ({ name, apiBaseUrl, apiKey, iamBaseUrl, osBaseUrl, clientId, active, source }))(listed.instances[0]),
    {
      name: "selise-cloud",
      apiBaseUrl: "https://api.seliseblocks.com",
      apiKey: ROOT,
      iamBaseUrl: "https://iam.seliseblocks.com",
      osBaseUrl: "https://os.seliseblocks.com",
      clientId: "4a633b13-1108-4fbf-84fd-b196c9dcdee2",
      active: true,
      source: "built-in"
    }
  );
  const human = await run(ctx, ["instance", "list"]);
  assert.match(human.stdout, /^\* selise-cloud /m);
  assert.deepEqual(await requests(ctx), [], "C11: listing makes no request");
});

test("H2, H15: instance add with a valid blocks.json saves the document's values (source discovery); --json prints one document, progress on stderr", async () => {
  const ctx = await setup();
  const result = await addAcme(ctx);
  const output = JSON.parse(result.stdout);
  assert.equal(output.added, true);
  assert.match(result.stderr, /Discovering the Blocks instance at https:\/\/os\.acme\.test/);
  const config = await readJson(join(ctx.configDir, "config.json"));
  const record = config.instances["acme-blocks"];
  assert.deepEqual(
    (({ apiBaseUrl, apiKey, iamBaseUrl, osBaseUrl, clientId, serviceVersion, platformVersion, source, displayName, apiRouting, discoveryUrl }) =>
      ({ apiBaseUrl, apiKey, iamBaseUrl, osBaseUrl, clientId, serviceVersion, platformVersion, source, displayName, apiRouting, discoveryUrl }))(record),
    {
      apiBaseUrl: "https://api.acme.test",
      apiKey: ACME_KEY,
      iamBaseUrl: "https://iam.acme.test",
      osBaseUrl: "https://os.acme.test",
      clientId: ACME_CLIENT,
      serviceVersion: "v4",
      platformVersion: "2026.12.0",
      source: "discovery",
      displayName: "Acme Blocks",
      apiRouting: "gateway",
      discoveryUrl: "https://os.acme.test/.well-known/blocks.json"
    }
  );
  assert.equal(config.configVersion, 2);
  assert.equal(config.activeInstance, "selise-cloud", "add without --use leaves the active instance alone");
  const sent = await requests(ctx);
  assert.deepEqual(sent.map((request) => request.url), [
    "https://os.acme.test/.well-known/blocks.json",
    `https://iam.acme.test/${ACME_KEY}/.well-known/openid-configuration`
  ]);
  for (const request of sent) {
    assert.equal(request.credentials, "omit");
    assert.equal(request.redirect, "manual");
    assert.deepEqual(Object.keys(request.headers), ["accept"], "C12: no Authorization, cookie or x-blocks-key");
  }
});

test("H2: the human output names the instance; --name and --display-name win over the document", async () => {
  const ctx = await setup();
  await setRoutes(ctx, acmeRoutes());
  const result = await run(ctx, ["instance", "add", "os.acme.test", "--name", "acme", "--display-name", "Acme", "--yes"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Added instance 'acme' \(Acme, v4, platform 2026\.12\.0\)\. API https:\/\/api\.acme\.test, X-Blocks-Key 9f1c…/);
});

test("H4, C6: runtime-config.js fallback needs --client-id; without it nothing is written", async () => {
  const ctx = await setup();
  const runtime = 'window.__BLOCKS_ENV__ = { BLOCKS_PUBLIC_API_BASE_URL: "https://dev-api.acme.test", BLOCKS_IAM_BASE_URL: "https://dev-iam.acme.test", BLOCKS_X_BLOCKS_KEY: "devkey", BLOCKS_OIDC_CLIENT_ID: "console-client", BLOCKS_OS_CLIENT_ID: "__BLOCKS_OS_CLIENT_ID__" };';
  await setRoutes(ctx, {
    "https://dev-api.acme.test/.well-known/blocks.json": { status: 404, body: "" },
    "https://dev-os.acme.test/.well-known/blocks.json": { status: 200, body: "<!doctype html><html></html>", headers: { "content-type": "text/html" } },
    "https://dev-os.acme.test/runtime-config.js": { body: runtime, headers: { "content-type": "application/javascript" } },
    ...iamDiscovery("https://dev-iam.acme.test", "devkey")
  });

  const missing = await run(ctx, ["instance", "add", "https://dev-api.acme.test", "--name", "dev", "--yes", "--json"]);
  assert.equal(missing.status, 1);
  assert.equal(errorOf(missing).code, "instance_client_id_required");
  assert.equal(existsSync(join(ctx.configDir, "config.json")), false, "no record written");

  const added = await run(ctx, ["instance", "add", "https://dev-api.acme.test", "--name", "dev", "--client-id", "dev-cli", "--yes", "--json"]);
  assert.equal(added.status, 0, added.stderr);
  const record = (await readJson(join(ctx.configDir, "config.json"))).instances.dev;
  assert.equal(record.source, "runtime-config");
  assert.equal(record.apiBaseUrl, "https://dev-api.acme.test");
  assert.equal(record.iamBaseUrl, "https://dev-iam.acme.test");
  assert.equal(record.osBaseUrl, "https://dev-os.acme.test");
  assert.equal(record.apiKey, "devkey");
  assert.equal(record.clientId, "dev-cli", "the console client in runtime-config.js is never used as the CLI client");
});

test("C6: a non-interactive add without --yes exits with confirmation_required and writes nothing", async () => {
  const ctx = await setup();
  await setRoutes(ctx, acmeRoutes());
  const result = await run(ctx, ["instance", "add", "https://os.acme.test", "--json"]);
  assert.equal(result.status, 1);
  assert.equal(errorOf(result).code, "confirmation_required");
  assert.equal(existsSync(join(ctx.configDir, "config.json")), false);
});

test("H5: --manual derives the IAM and OS URLs, validates IAM and saves source manual", async () => {
  const ctx = await setup();
  await setRoutes(ctx, iamDiscovery("https://iam.corp.test", "corpkey"));
  const result = await run(ctx, ["instance", "add", "corp", "--manual", "--api-url", "https://api.corp.test", "--x-blocks-key", "corpkey", "--client-id", "corp-cli", "--yes", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  const record = (await readJson(join(ctx.configDir, "config.json"))).instances.corp;
  assert.equal(record.source, "manual");
  assert.equal(record.iamBaseUrl, "https://iam.corp.test");
  assert.equal(record.osBaseUrl, "https://os.corp.test");
  assert.deepEqual((await requests(ctx)).map((request) => request.url), [`https://iam.corp.test/corpkey/.well-known/openid-configuration`]);
});

test("C1: an insecure URL exits with instance_url_insecure before any request", async () => {
  const ctx = await setup();
  for (const url of ["http://os.acme.test", "ftp://os.acme.test"]) {
    const result = await run(ctx, ["instance", "add", url, "--yes", "--json"]);
    assert.equal(result.status, 1);
    assert.equal(errorOf(result).code, "instance_url_insecure");
  }
  assert.deepEqual(await requests(ctx), []);
});

test("C2: when every discovery step fails the error names each URL with its status and suggests --manual", async () => {
  const ctx = await setup();
  await setRoutes(ctx, {
    "https://api.gone.test/.well-known/blocks.json": { status: 404, body: "" },
    "https://os.gone.test/.well-known/blocks.json": { status: 503, body: { error: "discovery_not_configured" } }
  });
  const result = await run(ctx, ["instance", "add", "https://api.gone.test", "--yes", "--json"]);
  assert.equal(result.status, 1);
  const error = errorOf(result);
  assert.equal(error.code, "instance_discovery_failed");
  assert.match(error.message, /https:\/\/api\.gone\.test\/\.well-known\/blocks\.json \(HTTP 404\)/);
  assert.match(error.message, /https:\/\/os\.gone\.test\/\.well-known\/blocks\.json \(HTTP 503\)/);
  assert.match(error.message, /https:\/\/os\.gone\.test\/runtime-config\.js \(network error/);
  assert.match(error.nextStep, /--manual/);
  assert.equal(existsSync(join(ctx.configDir, "config.json")), false);
});

test("C5: serviceVersion v1 is refused; apiRouting os-host is refused; an out-of-range platform warns, or refuses in strict mode", async () => {
  const ctx = await setup();
  await setRoutes(ctx, acmeRoutes(blocksJson({ serviceVersion: "v1" })));
  let result = await run(ctx, ["instance", "add", "https://os.acme.test", "--yes", "--json"]);
  assert.equal(errorOf(result).code, "instance_unsupported_version");
  assert.match(errorOf(result).message, /Instance at https:\/\/os\.acme\.test runs Blocks v1; this CLI supports v4 only\./);

  await setRoutes(ctx, acmeRoutes(blocksJson({ apiRouting: "os-host" })));
  result = await run(ctx, ["instance", "add", "https://os.acme.test", "--yes", "--json"]);
  assert.equal(errorOf(result).code, "instance_routing_unsupported");
  assert.match(errorOf(result).message, /does not expose the Blocks API gateway routes this CLI needs \(apiRouting: os-host\)/);

  await setRoutes(ctx, acmeRoutes(blocksJson({ platformVersion: "2030.1.0" })));
  result = await run(ctx, ["instance", "add", "https://os.acme.test", "--yes", "--json", "--strict-version"]);
  assert.equal(errorOf(result).code, "instance_unsupported_version");
  result = await run(ctx, ["instance", "add", "https://os.acme.test", "--yes", "--json"], { env: { BLOCKS_CLI_STRICT_VERSION: "1" } });
  assert.equal(errorOf(result).code, "instance_unsupported_version");
  assert.equal(existsSync(join(ctx.configDir, "config.json")), false);

  result = await run(ctx, ["instance", "add", "https://os.acme.test", "--yes", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /Warning: Instance at https:\/\/os\.acme\.test runs Blocks 2030\.1\.0; this CLI supports >=2026\.12\.0 <2028\.0\.0\. Some commands may fail\./);
  assert.equal(JSON.parse(result.stdout).added, true);
});

test("C7: adding the same name or the same API URL + X-Blocks-Key again exits with instance_exists naming it", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  let result = await run(ctx, ["instance", "add", "https://os.acme.test", "--name", "other", "--yes", "--json"]);
  assert.equal(errorOf(result).code, "instance_exists");
  assert.match(errorOf(result).message, /'acme'/);
  assert.equal(errorOf(result).nextStep, "blocks instance show --refresh acme");
  result = await run(ctx, ["instance", "add", "https://os.acme.test", "--name", "acme", "--yes", "--json"]);
  assert.equal(errorOf(result).code, "instance_exists");
});

test("C8: selise-cloud cannot be removed or refreshed; invalid and reserved names are refused", async () => {
  const ctx = await setup();
  assert.equal(errorOf(await run(ctx, ["instance", "remove", "selise-cloud", "--yes", "--json"])).code, "instance_builtin_readonly");
  assert.equal(errorOf(await run(ctx, ["instance", "show", "selise-cloud", "--refresh", "--json"])).code, "instance_builtin_readonly");
  await setRoutes(ctx, iamDiscovery("https://iam.corp.test", "corpkey"));
  for (const name of ["Bad_Name", "-lead", "selise-cloud", "a".repeat(64)]) {
    const result = await run(ctx, ["instance", "add", name, "--manual", "--api-url", "https://api.corp.test", "--x-blocks-key", "corpkey", "--client-id", "c", "--yes", "--json"]);
    assert.equal(errorOf(result).code, "instance_name_invalid", name);
  }
  assert.equal(errorOf(await run(ctx, ["instance", "use", "nope", "--json"])).code, "instance_not_found");
  assert.equal(errorOf(await run(ctx, ["auth", "status", "--instance", "nope", "--json"])).code, "instance_not_found");
});

test("H6: instance use activates the instance and its last account; later commands call that instance's API host", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  await writeFile(join(ctx.configDir, "config.json"), JSON.stringify({
    ...(await readJson(join(ctx.configDir, "config.json"))),
    accounts: {
      default: {},
      worker: { instance: "acme", createdAt: "2026-01-01T00:00:00.000Z", updatedAt: "2026-01-01T00:00:00.000Z" }
    },
    activeAccount: "worker"
  }));
  await writeTokens(ctx, { worker: accountToken(ACME_KEY), default: accountToken(ROOT) });

  let result = await run(ctx, ["instance", "use", "selise-cloud", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { activeInstance: "selise-cloud", activeAccount: "default", pinned: null });

  result = await run(ctx, ["instance", "use", "acme", "--json"]);
  assert.deepEqual(JSON.parse(result.stdout), { activeInstance: "acme", activeAccount: "worker", pinned: null });
  assert.equal(existsSync(join(ctx.cwd, "blocks.json")), false, "instance use does not touch blocks.json");

  await writeFile(ctx.log, "");
  await setRoutes(ctx, { "https://api.acme.test/os/v4/Project/Gets": { body: { isSuccess: true, data: [] } } });
  await run(ctx, ["projects", "list", "--json"]);
  const sent = await requests(ctx);
  assert.ok(sent.length > 0);
  for (const request of sent) assert.equal(new URL(request.url).origin, "https://api.acme.test");
});

test("H6: instance use on an instance with no account leaves no active account and says to log in", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  const result = await run(ctx, ["instance", "use", "acme"]);
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Run 'blocks login' to sign in to acme\./);
  const status = await run(ctx, ["auth", "status", "--json"]);
  assert.equal(errorOf(status).code, "account_not_selected");
  assert.match(errorOf(status).nextStep, /blocks login --instance acme/);
});

test("H7: login --instance --account runs the device flow on the instance's IAM with its client and key, and binds the account", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  const accessToken = fakeJwt({ exp: Math.floor(Date.now() / 1000) + 3600, tenant_id: ACME_KEY });
  await setRoutes(ctx, {
    "POST https://iam.acme.test/api/oidc/device_authorization": {
      body: { device_code: "dc", user_code: "UC-1", verification_uri: "https://iam.acme.test/device", expires_in: 60, interval: 1 }
    },
    "POST https://iam.acme.test/api/oidc/token": {
      body: { access_token: accessToken, refresh_token: "acme-refresh", expires_in: 3600, token_type: "Bearer" }
    }
  });
  await writeFile(ctx.log, "");
  const result = await run(ctx, ["login", "--instance", "acme", "--account", "a", "--json"]);
  assert.equal(result.status, 0, result.stderr);

  const sent = await requests(ctx);
  const device = sent.find((request) => request.url.endsWith("/api/oidc/device_authorization"));
  assert.equal(device.url, "https://iam.acme.test/api/oidc/device_authorization");
  assert.equal(device.headers["x-blocks-key"], ACME_KEY);
  assert.match(device.body, new RegExp(`client_id=${ACME_CLIENT}`));
  for (const request of sent) {
    assert.ok(new URL(request.url).hostname.endsWith("acme.test"), `C17: ${request.url} stays on the instance`);
  }

  const config = await readJson(join(ctx.configDir, "config.json"));
  assert.equal(config.accounts.a.instance, "acme");
  assert.equal(config.activeInstance, "acme");
  assert.equal(config.activeAccount, "a");
  assert.equal(config.instances.acme.lastAccount, "a");
  assert.equal(config.accounts.a.apiUrl, "https://api.acme.test", "C14: legacy fields written from the instance");
  assert.equal(config.accounts.a.rootTenantId, ACME_KEY);
  assert.equal(config.accounts.a.clientId, ACME_CLIENT);

  const again = await run(ctx, ["login", "--instance", "selise-cloud", "--account", "a", "--json"]);
  assert.equal(errorOf(again).code, "account_instance_mismatch");
});

test("H8, H9, C9: blocks use pins the instance; the pin resolves by identity whatever the active instance or local name", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  const config = await readJson(join(ctx.configDir, "config.json"));
  await writeFile(join(ctx.configDir, "config.json"), JSON.stringify({
    ...config,
    activeInstance: "acme",
    activeAccount: "worker",
    accounts: { default: {}, worker: { instance: "acme" } }
  }));
  const projectToken = fakeJwt({ exp: Math.floor(Date.now() / 1000) + 3600, tenant_id: "proj-1" });
  await writeTokens(ctx, {
    worker: {
      ...accountToken(ACME_KEY),
      projects: { "proj-1": { accessToken: projectToken, accountTenant: ACME_KEY, expiresAt: new Date(Date.now() + 3_600_000).toISOString(), refreshToken: "p" } }
    }
  });

  const used = await run(ctx, ["use", "proj-1", "--json"]);
  assert.equal(used.status, 0, used.stderr);
  const pin = await readJson(join(ctx.cwd, "blocks.json"));
  assert.deepEqual(pin, {
    instance: { name: "acme", apiBaseUrl: "https://api.acme.test", apiKey: ACME_KEY, osBaseUrl: "https://os.acme.test" },
    project: { tenantId: "proj-1" }
  });

  assert.equal((await run(ctx, ["instance", "use", "selise-cloud"])).status, 0);
  await setRoutes(ctx, { "https://api.acme.test/os/v4/Project/Gets": { body: { isSuccess: true, data: [] } } });
  await writeFile(ctx.log, "");
  await run(ctx, ["projects", "list", "--account", "worker", "--json"]);
  let sent = await requests(ctx);
  assert.ok(sent.length > 0);
  for (const request of sent) assert.equal(new URL(request.url).origin, "https://api.acme.test", "H9: the folder's pin wins over the active instance");

  const listed = JSON.parse((await run(ctx, ["instance", "list", "--json"])).stdout);
  assert.equal(listed.projectInstance, "acme");

  // Outside the folder, the account belongs to another instance than the active one.
  const outside = await run(ctx, ["auth", "status", "--account", "worker", "--instance", "selise-cloud", "--json"], { cwd: ctx.home });
  assert.equal(errorOf(outside).code, "account_instance_mismatch", "C10");

  // Renamed locally: still resolved by identity.
  const renamed = await readJson(join(ctx.configDir, "config.json"));
  renamed.instances.acme2 = { ...renamed.instances.acme, name: "acme2" };
  delete renamed.instances.acme;
  renamed.accounts.worker.instance = "acme2";
  renamed.activeInstance = "selise-cloud";
  await writeFile(join(ctx.configDir, "config.json"), JSON.stringify(renamed));
  await writeFile(ctx.log, "");
  const status = await run(ctx, ["auth", "status", "--json"]);
  assert.equal(status.status, 0, status.stderr);
  sent = await requests(ctx);
  assert.deepEqual(sent, [], "C11: resolution makes no request");

  // Same name, other key: instance_mismatch, never a fallback.
  await writeFile(join(ctx.cwd, "blocks.json"), JSON.stringify({ instance: { ...pin.instance, name: "acme2", apiKey: "other" }, project: pin.project }));
  let result = await run(ctx, ["auth", "status", "--json"]);
  assert.equal(errorOf(result).code, "instance_mismatch");
  assert.equal(errorOf(result).nextStep, "blocks instance add https://os.acme.test");

  await writeFile(join(ctx.cwd, "blocks.json"), JSON.stringify({ instance: { name: "zeta", apiBaseUrl: "https://api.zeta.test", apiKey: "z", osBaseUrl: "https://os.zeta.test" } }));
  result = await run(ctx, ["auth", "status", "--json"]);
  assert.equal(errorOf(result).code, "instance_not_configured");
  assert.equal(errorOf(result).nextStep, "blocks instance add https://os.zeta.test");
});

test("H10, C15: export prints exactly the extension's two keys; the cli format carries instance fields only", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  await writeTokens(ctx, { default: accountToken(ROOT) });
  const extension = await run(ctx, ["instance", "export", "acme"]);
  assert.equal(extension.status, 0, extension.stderr);
  assert.deepEqual(JSON.parse(extension.stdout), { BLOCKS_PUBLIC_API_BASE_URL: "https://api.acme.test", BLOCKS_X_BLOCKS_KEY: ACME_KEY });

  const cli = JSON.parse((await run(ctx, ["instance", "export", "--format", "cli"])).stdout);
  assert.equal(cli.blocksInstances, 1);
  assert.deepEqual(cli.instances.map((instance) => instance.name), ["selise-cloud", "acme"]);
  assert.deepEqual(Object.keys(cli.instances[1]).sort(), ["apiBaseUrl", "apiKey", "clientId", "displayName", "iamBaseUrl", "name", "osBaseUrl", "platformVersion", "serviceVersion"]);

  for (const args of [["instance", "export", "--format", "cli"], ["instance", "list", "--json"], ["instance", "show", "acme", "--json"], ["instance", "export"]]) {
    const output = (await run(ctx, args)).stdout;
    assert.doesNotMatch(output, /eyJ|refresh-|accessToken|refreshToken|secret/i, args.join(" "));
  }
});

test("H11, C16, C7: import takes the extension JSON, fills IAM URL and client from discovery; bad JSON names the field", async () => {
  const ctx = await setup();
  await setRoutes(ctx, acmeRoutes());
  const json = JSON.stringify({ BLOCKS_PUBLIC_API_BASE_URL: "https://api.acme.test", BLOCKS_X_BLOCKS_KEY: ACME_KEY });
  const imported = await run(ctx, ["instance", "import", "-", "--name", "acme", "--yes", "--json"], { input: json });
  assert.equal(imported.status, 0, imported.stderr);
  const record = (await readJson(join(ctx.configDir, "config.json"))).instances.acme;
  assert.equal(record.source, "import");
  assert.equal(record.iamBaseUrl, "https://iam.acme.test");
  assert.equal(record.clientId, ACME_CLIENT);
  assert.equal((await requests(ctx))[0].url, "https://os.acme.test/.well-known/blocks.json", "discovery on the derived os origin");

  const duplicate = await run(ctx, ["instance", "import", "-", "--name", "dev2", "--client-id", "x", "--yes", "--json"], { input: json });
  assert.equal(errorOf(duplicate).code, "instance_exists");

  const cases = [
    [JSON.stringify({ BLOCKS_PUBLIC_API_BASE_URL: "ftp://x", BLOCKS_X_BLOCKS_KEY: "k" }), "BLOCKS_PUBLIC_API_BASE_URL must start with http:// or https://"],
    [JSON.stringify({ BLOCKS_PUBLIC_API_BASE_URL: "", BLOCKS_X_BLOCKS_KEY: "k" }), "BLOCKS_PUBLIC_API_BASE_URL must be a non-empty string"],
    [JSON.stringify({ BLOCKS_PUBLIC_API_BASE_URL: "https://api.x.test", BLOCKS_X_BLOCKS_KEY: " " }), "BLOCKS_X_BLOCKS_KEY must be a non-empty string"],
    ["[1]", "Configuration must be a JSON object"],
    ["not json", "Enter valid JSON"]
  ];
  for (const [input, message] of cases) {
    const result = await run(ctx, ["instance", "import", "-", "--name", "bad", "--yes", "--json"], { input });
    assert.equal(result.status, 1);
    assert.equal(errorOf(result).code, "instance_import_invalid");
    assert.equal(errorOf(result).message, message);
  }
});

test("H11: the CLI export format imports into another config", async () => {
  const source = await setup();
  await addAcme(source, ["--name", "acme"]);
  const exported = (await run(source, ["instance", "export", "acme", "--format", "cli"])).stdout;
  const target = await setup();
  await setRoutes(target, iamDiscovery());
  const result = await run(target, ["instance", "import", "-", "--yes", "--json"], { input: exported });
  assert.equal(result.status, 0, result.stderr);
  const record = (await readJson(join(target.configDir, "config.json"))).instances.acme;
  assert.equal(record.source, "import");
  assert.equal(record.clientId, ACME_CLIENT);
});

test("H13: BLOCKS_CLI_INSTANCE selects the instance unless --instance is given; BLOCKS_CLI_* override one field each", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  const config = await readJson(join(ctx.configDir, "config.json"));
  config.instances.acme.lastAccount = "worker";
  await writeFile(join(ctx.configDir, "config.json"), JSON.stringify({ ...config, accounts: { default: {}, worker: { instance: "acme" } }, activeAccount: "default" }));
  await writeTokens(ctx, { worker: accountToken(ACME_KEY), default: accountToken(ROOT) });
  await setRoutes(ctx, {
    "https://api.acme.test/os/v4/Project/Gets": { body: { isSuccess: true, data: [] } },
    "https://ci-api.acme.test/os/v4/Project/Gets": { body: { isSuccess: true, data: [] } },
    "https://api.seliseblocks.com/os/v4/Project/Gets": { body: { isSuccess: true, data: [] } }
  });

  const origins = async (args, env) => {
    await writeFile(ctx.log, "");
    await run(ctx, args, { env });
    return [...new Set((await requests(ctx)).map((request) => new URL(request.url).origin))];
  };
  assert.deepEqual(await origins(["projects", "list", "--json"], { BLOCKS_CLI_INSTANCE: "acme" }), ["https://api.acme.test"]);
  assert.deepEqual(await origins(["projects", "list", "--json", "--instance", "selise-cloud"], { BLOCKS_CLI_INSTANCE: "acme" }), ["https://api.seliseblocks.com"]);
  assert.deepEqual(await origins(["projects", "list", "--json"], { BLOCKS_CLI_INSTANCE: "acme", BLOCKS_CLI_API_URL: "https://ci-api.acme.test" }), ["https://ci-api.acme.test"]);

  const status = await run(ctx, ["auth", "status"], { env: { BLOCKS_CLI_INSTANCE: "acme" } });
  assert.match(status.stdout, /^Instance: acme$/m);
});

test("H14: instance remove logs out and deletes its accounts, deletes the instance and falls back to selise-cloud", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme", "--use"]);
  const config = await readJson(join(ctx.configDir, "config.json"));
  await writeFile(join(ctx.configDir, "config.json"), JSON.stringify({ ...config, accounts: { default: {}, worker: { instance: "acme" } }, activeAccount: "worker" }));
  await writeTokens(ctx, { worker: accountToken(ACME_KEY), default: accountToken(ROOT) });
  await setRoutes(ctx, { "POST https://api.acme.test/iam/v4/auth/logout": { body: { isSuccess: true } } });
  await writeFile(ctx.log, "");

  const refused = await run(ctx, ["instance", "remove", "acme", "--json"]);
  assert.equal(errorOf(refused).code, "confirmation_required");

  const result = await run(ctx, ["instance", "remove", "acme", "--yes", "--json"]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { removed: "acme", accountsRemoved: ["worker"], activeInstance: "selise-cloud" });
  const after = await readJson(join(ctx.configDir, "config.json"));
  assert.equal(after.instances.acme, undefined);
  assert.equal(after.accounts.worker, undefined);
  assert.equal(after.activeInstance, "selise-cloud");
  const tokens = await readJson(join(ctx.configDir, "tokens.json"));
  assert.equal(tokens.accounts.worker, undefined);
  assert.ok(tokens.accounts.default, "other instances' tokens are kept");
  for (const request of await requests(ctx)) {
    assert.equal(new URL(request.url).hostname, "api.acme.test", "C17: the removed instance's tokens go only to its own host");
  }
});

test("C11: ordinary commands resolve the instance without any network request", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme", "--use"]);
  await writeFile(ctx.log, "");
  for (const args of [["instance", "list"], ["instance", "show"], ["instance", "export"], ["auth", "status", "--instance", "selise-cloud"], ["doctor", "--json"]]) {
    await run(ctx, args);
  }
  assert.deepEqual(await requests(ctx), []);
});

test("Section 12 performance: instance list with 20 instances and auth status (process spawn, median of 5)", async () => {
  const ctx = await setup();
  const now = new Date().toISOString();
  const instances = {};
  for (let index = 0; index < 20; index++) {
    instances[`inst-${index}`] = {
      name: `inst-${index}`, serviceVersion: "v4", apiBaseUrl: `https://api.i${index}.test`, apiKey: `k${index}`,
      iamBaseUrl: `https://iam.i${index}.test`, osBaseUrl: `https://os.i${index}.test`, clientId: `c${index}`,
      apiRouting: "gateway", source: "manual", createdAt: now, updatedAt: now
    };
  }
  await writeFile(join(ctx.configDir, "config.json"), JSON.stringify({ configVersion: 2, activeInstance: "selise-cloud", activeAccount: "default", accounts: { default: {} }, instances }));
  const median = async (args) => {
    const samples = [];
    for (let index = 0; index < 5; index++) {
      const started = process.hrtime.bigint();
      const result = await run(ctx, args);
      samples.push(Number(process.hrtime.bigint() - started) / 1e6);
      assert.equal(result.status, 0, result.stderr);
    }
    return samples.sort((a, b) => a - b)[2];
  };
  const list = await median(["instance", "list", "--json"]);
  const status = await median(["auth", "status", "--json"]);
  console.log(`perf: instance list (20 instances) ${list.toFixed(0)} ms, auth status ${status.toFixed(0)} ms (process spawn, median of 5)`);
  assert.equal(JSON.parse((await run(ctx, ["instance", "list", "--json"])).stdout).instances.length, 21);
});

test("show --refresh updates the record from discovery (never its name) and refuses to move it to other hosts", async () => {
  const ctx = await setup();
  await addAcme(ctx, ["--name", "acme"]);
  await setRoutes(ctx, acmeRoutes(blocksJson({ platformVersion: "2027.1.0", name: "Acme Renamed" })));
  const refreshed = await run(ctx, ["instance", "show", "acme", "--refresh", "--json"]);
  assert.equal(refreshed.status, 0, refreshed.stderr);
  const shown = JSON.parse(refreshed.stdout).instance;
  assert.equal(shown.name, "acme");
  assert.equal(shown.platformVersion, "2027.1.0");
  assert.equal((await readJson(join(ctx.configDir, "config.json"))).instances.acme.platformVersion, "2027.1.0");

  await setRoutes(ctx, { ...acmeRoutes(blocksJson({ rootTenantId: "otherkey" })), ...iamDiscovery("https://iam.acme.test", "otherkey") });
  const moved = await run(ctx, ["instance", "show", "acme", "--refresh", "--json"]);
  assert.equal(errorOf(moved).code, "instance_mismatch");
  assert.equal((await readJson(join(ctx.configDir, "config.json"))).instances.acme.apiKey, ACME_KEY);
});
