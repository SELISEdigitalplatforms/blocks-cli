import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const tempDirs = [];
test.after(() => Promise.all(tempDirs.map((dir) => rm(dir, { force: true, recursive: true }))));

// `blocks use` from project A to project B when B cannot be started (report
// da6f8694): the CLI must not be left in root-tenant account mode.

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");
process.env.BLOCKS_NO_UPDATE_CHECK = "1";
const LOCK_DIR = ".auth-transition.lock";

function fakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.`;
}

const expiresIn = () => Math.floor(Date.now() / 1000) + 3600;

/**
 * A fake IAM with single-use refresh tokens, like the real one: starting an
 * impersonation spends the account refresh token, and only stopping it hands a
 * fresh one back. `refuse` lists tenants whose impersonation IAM rejects.
 */
async function startIam(configDir) {
  const state = { calls: [], refuse: new Set(), liveRefresh: new Set(["account-refresh-0"]), issued: 0, lockMarks: [] };
  const issue = (prefix) => {
    state.issued += 1;
    const token = `${prefix}-refresh-${state.issued}`;
    state.liveRefresh.add(token);
    return token;
  };

  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString("utf8");
    const body = text ? JSON.parse(text) : {};
    const lockHeld = existsSync(join(configDir, LOCK_DIR));
    // A file dropped into the lock directory survives only while that one lock is held.
    const sameLock = lockHeld && existsSync(join(configDir, LOCK_DIR, "seen-by-iam"));
    if (lockHeld) await writeFile(join(configDir, LOCK_DIR, "seen-by-iam"), "");

    let status = 200;
    let result;
    if (request.url === "/iam/v4/auth/impersonate") {
      state.calls.push(`impersonate:${body.targeted_tenant_id}`);
      state.lockMarks.push({ call: `impersonate:${body.targeted_tenant_id}`, lockHeld, sameLock });
      if (!state.liveRefresh.has(body.refresh_token)) {
        status = 400;
        result = { error: "invalid_grant", error_description: "Refresh token was already used." };
      } else if (state.refuse.has(body.targeted_tenant_id)) {
        status = 400;
        result = { error: "invalid_request", error_description: "Target tenant is not shared with this account." };
      } else {
        state.liveRefresh.delete(body.refresh_token);
        result = {
          access_token: fakeJwt({ exp: expiresIn(), tenant_id: body.targeted_tenant_id }),
          expires_in: 3600,
          refresh_token: issue(body.targeted_tenant_id)
        };
      }
    } else if (request.url === "/iam/v4/auth/impersonation/stop") {
      state.calls.push("stop");
      state.lockMarks.push({ call: "stop", lockHeld, sameLock });
      if (!state.liveRefresh.has(body.refresh_token)) {
        status = 400;
        result = { error: "invalid_grant" };
      } else {
        state.liveRefresh.delete(body.refresh_token);
        result = {
          access_token: fakeJwt({ exp: expiresIn(), tenant_id: "alpha-root" }),
          expires_in: 3600,
          refresh_token: issue("account")
        };
      }
    } else {
      state.calls.push(`${request.method} ${request.url}`);
      status = 404;
      result = { error: `Unexpected ${request.url}` };
    }

    response.statusCode = status;
    response.setHeader("connection", "close");
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify(result));
  });

  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const { port } = server.address();
  return {
    close: () => new Promise((resolveClose) => { server.closeAllConnections(); server.close(resolveClose); }),
    state,
    url: `http://127.0.0.1:${port}`
  };
}

async function setup() {
  const base = await mkdtemp(join(tmpdir(), "blocks-use-switch-"));
  tempDirs.push(base);
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(cwd, { recursive: true });
  await mkdir(configDir, { recursive: true });
  const iam = await startIam(configDir);
  await writeFile(join(configDir, "config.json"), `${JSON.stringify({
    activeAccount: "alpha",
    accounts: {
      alpha: {
        apiUrl: iam.url, clientId: "client-id", createdAt: "2026-01-01T00:00:00.000Z",
        oidcUrl: iam.url, osUrl: iam.url, rootTenantId: "alpha-root",
        scope: "openid profile offline_access", updatedAt: "2026-01-01T00:00:00.000Z"
      }
    }
  }, null, 2)}\n`);
  await writeFile(join(configDir, "tokens.json"), `${JSON.stringify({
    accounts: {
      alpha: {
        account: {
          accessToken: fakeJwt({ exp: expiresIn(), tenant_id: "alpha-root" }),
          accountTenant: "alpha-root",
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          refreshToken: "account-refresh-0"
        }
      }
    }
  }, null, 2)}\n`);
  const env = { ...process.env, BLOCKS_CONFIG_DIR: configDir, BLOCKS_SECRET_STORE: "file", BLOCKS_OPEN_BROWSER: "0" };
  return { configDir, cwd, env, iam };
}

function run(args, { cwd, env }) {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, [bin, ...args], { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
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

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

async function sessionState({ configDir, cwd }) {
  const config = await readJson(join(configDir, "config.json"));
  const store = await readJson(join(configDir, "tokens.json"));
  const workspace = existsSync(join(cwd, "blocks.json")) ? await readJson(join(cwd, "blocks.json")) : {};
  const projects = store.accounts.alpha?.projects ?? {};
  return {
    hasAccountTokens: Boolean(store.accounts.alpha?.account),
    projectTokenTenants: Object.fromEntries(Object.entries(projects).map(([tenant, token]) => [
      tenant,
      JSON.parse(Buffer.from(token.accessToken.split(".")[1], "base64url").toString("utf8")).tenant_id
    ])),
    selected: config.accounts.alpha.selectedProject?.tenantId,
    workspaceSelected: workspace.project?.tenantId
  };
}

async function selectA(ctx) {
  const selected = await run(["use", "tenant-a", "--json"], ctx);
  assert.equal(selected.status, 0, selected.stderr);
  ctx.iam.state.calls.length = 0;
  ctx.iam.state.lockMarks.length = 0;
}

test("use: switching A to B still stops A, starts B and selects B (H4)", async () => {
  const ctx = await setup();
  try {
    await selectA(ctx);
    const switched = await run(["use", "tenant-b", "--json"], ctx);
    assert.equal(switched.status, 0, switched.stderr);
    assert.deepEqual(JSON.parse(switched.stdout), { account: "alpha", impersonated: true, tenantId: "tenant-b" });
    assert.deepEqual(ctx.iam.state.calls, ["stop", "impersonate:tenant-b"]);
    assert.deepEqual(await sessionState(ctx), {
      hasAccountTokens: false,
      projectTokenTenants: { "tenant-b": "tenant-b" },
      selected: "tenant-b",
      workspaceSelected: "tenant-b"
    });
  } finally {
    await ctx.iam.close();
  }
});

test("use: a refused switch restarts A and keeps it selected (H5, C5, C6)", async () => {
  const ctx = await setup();
  try {
    await selectA(ctx);
    ctx.iam.state.refuse.add("tenant-b");
    const failed = await run(["use", "tenant-b", "--json"], ctx);
    assert.equal(failed.status, 1);
    assert.deepEqual(JSON.parse(failed.stderr), {
      code: "project_switch_failed",
      message: "Could not select project tenant-b: Target tenant is not shared with this account. Still using project tenant-a.",
      nextStep: "blocks use tenant-b after fixing the cause"
    });
    assert.deepEqual(ctx.iam.state.calls, ["stop", "impersonate:tenant-b", "impersonate:tenant-a"]);
    // Project mode for A again -- no account-mode tokens left behind.
    assert.deepEqual(await sessionState(ctx), {
      hasAccountTokens: false,
      projectTokenTenants: { "tenant-a": "tenant-a" },
      selected: "tenant-a",
      workspaceSelected: "tenant-a"
    });
    // C6: the stop, the refused start and the restore all ran under one hold of the auth lock.
    assert.deepEqual(ctx.iam.state.lockMarks.map((mark) => mark.lockHeld), [true, true, true]);
    assert.deepEqual(ctx.iam.state.lockMarks.map((mark) => mark.sameLock), [false, true, true]);
    assert.equal(existsSync(join(ctx.configDir, LOCK_DIR)), false);
  } finally {
    await ctx.iam.close();
  }
});

test("use: the root tenant is refused the same way and A stays active (C5)", async () => {
  const ctx = await setup();
  try {
    await selectA(ctx);
    ctx.iam.state.refuse.add("alpha-root");
    const failed = await run(["use", "alpha-root", "--json"], ctx);
    assert.equal(failed.status, 1);
    assert.equal(JSON.parse(failed.stderr).code, "project_switch_failed");
    assert.equal((await sessionState(ctx)).selected, "tenant-a");
    assert.deepEqual((await sessionState(ctx)).projectTokenTenants, { "tenant-a": "tenant-a" });
  } finally {
    await ctx.iam.close();
  }
});

test("use: when A cannot be restarted either, the selection is cleared and project commands stop (C4)", async () => {
  const ctx = await setup();
  try {
    await selectA(ctx);
    ctx.iam.state.refuse.add("tenant-b");
    ctx.iam.state.refuse.add("tenant-a");
    const failed = await run(["use", "tenant-b", "--json"], ctx);
    assert.equal(failed.status, 1);
    assert.deepEqual(JSON.parse(failed.stderr), {
      code: "project_not_selected",
      message: "Could not select project tenant-b, and project tenant-a could not be restored: Target tenant is not shared with this account.",
      nextStep: "blocks use <tenantId>"
    });
    const state = await sessionState(ctx);
    assert.equal(state.selected, undefined);
    assert.equal(state.workspaceSelected, undefined);
    assert.deepEqual(state.projectTokenTenants, {});

    ctx.iam.state.calls.length = 0;
    const later = await run(["logic", "scheduler", "list", "--json"], ctx);
    assert.equal(later.status, 1);
    assert.equal(JSON.parse(later.stderr).code, "project_not_selected");
    assert.deepEqual(ctx.iam.state.calls, []);
  } finally {
    await ctx.iam.close();
  }
});

test("use: selecting the current project again does not stop and restart it (C7)", async () => {
  const ctx = await setup();
  try {
    await selectA(ctx);
    const again = await run(["use", "tenant-a", "--json"], ctx);
    assert.equal(again.status, 0, again.stderr);
    assert.deepEqual(ctx.iam.state.calls, []);
    assert.equal((await sessionState(ctx)).selected, "tenant-a");
  } finally {
    await ctx.iam.close();
  }
});

test("use: the switch writes the instance pin next to the project pin, and the pin wins over the active instance (#91 H8, H9)", async () => {
  const ctx = await setup();
  try {
    await selectA(ctx);
    const workspace = await readJson(join(ctx.cwd, "blocks.json"));
    assert.deepEqual(workspace, {
      instance: { name: "migrated-alpha", apiBaseUrl: ctx.iam.url, apiKey: "alpha-root", osBaseUrl: ctx.iam.url },
      project: { tenantId: "tenant-a" }
    });

    // Another instance becomes active; in this folder the pin still selects the account's instance.
    const active = await run(["instance", "use", "selise-cloud", "--json"], ctx);
    assert.equal(active.status, 0, active.stderr);
    const switched = await run(["use", "tenant-b", "--json"], ctx);
    assert.equal(switched.status, 0, switched.stderr);
    assert.deepEqual(ctx.iam.state.calls, ["stop", "impersonate:tenant-b"]);
    assert.equal((await readJson(join(ctx.cwd, "blocks.json"))).instance.name, "migrated-alpha");
  } finally {
    await ctx.iam.close();
  }
});
