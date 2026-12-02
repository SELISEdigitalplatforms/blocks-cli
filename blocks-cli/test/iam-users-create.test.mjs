import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

const tempDirs = [];
test.after(() => Promise.all(tempDirs.map((dir) => rm(dir, { force: true, recursive: true }))));

// `iam users create --no-send-mail / --no-notify-user` (report aa0bc957).

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");
process.env.BLOCKS_NO_UPDATE_CHECK = "1";

async function setup(apiUrl = "https://api.example.test") {
  const base = await mkdtemp(join(tmpdir(), "blocks-iam-users-create-"));
  tempDirs.push(base);
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(cwd, { recursive: true });
  await mkdir(configDir, { recursive: true });
  await writeFile(join(configDir, "config.json"), `${JSON.stringify({
    activeAccount: "alpha",
    accounts: {
      alpha: {
        apiUrl, clientId: "client-id", createdAt: "2026-01-01T00:00:00.000Z",
        oidcUrl: apiUrl, osUrl: apiUrl, rootTenantId: "alpha-root", scope: "openid",
        selectedProject: { tenantId: "target-project" }, updatedAt: "2026-01-01T00:00:00.000Z"
      }
    }
  }, null, 2)}\n`);
  await writeFile(join(configDir, "tokens.json"), `${JSON.stringify({
    accounts: { alpha: { projects: { "target-project": { accessToken: "t", expiresAt: new Date(Date.now() + 3e6).toISOString() } } } }
  }, null, 2)}\n`);
  return { cwd, env: { ...process.env, BLOCKS_CONFIG_DIR: configDir, BLOCKS_SECRET_STORE: "file", BLOCKS_OPEN_BROWSER: "0" } };
}

async function startIam() {
  const bodies = [];
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    if (request.url === "/iam/v4/iam/users/create") bodies.push(JSON.parse(Buffer.concat(chunks).toString("utf8")));
    response.setHeader("connection", "close");
    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify({ isSuccess: true, itemId: "user-1" }));
  });
  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  return {
    bodies,
    close: () => new Promise((resolveClose) => { server.closeAllConnections(); server.close(resolveClose); }),
    url: `http://127.0.0.1:${server.address().port}`
  };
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

test("iam users create --no-send-mail sends sendMail:false (H9)", async () => {
  const iam = await startIam();
  const ctx = await setup(iam.url);
  try {
    const created = await run(["iam", "users", "create", "--email", "x@example.test", "--no-send-mail", "--yes", "--json"], ctx);
    assert.equal(created.status, 0, created.stderr);
    assert.deepEqual(iam.bodies, [{ email: "x@example.test", sendMail: false }]);
  } finally {
    await iam.close();
  }
});

test("iam users create --no-notify-user sends notifyUser:false (H10)", async () => {
  const iam = await startIam();
  const ctx = await setup(iam.url);
  try {
    const created = await run(["iam", "users", "create", "--email", "x@example.test", "--no-notify-user", "--yes", "--json"], ctx);
    assert.equal(created.status, 0, created.stderr);
    assert.deepEqual(iam.bodies, [{ email: "x@example.test", notifyUser: false }]);
  } finally {
    await iam.close();
  }
});

test("iam users create without the flags sends neither key (unchanged default)", async () => {
  const iam = await startIam();
  const ctx = await setup(iam.url);
  try {
    const created = await run(["iam", "users", "create", "--email", "x@example.test", "--yes", "--json"], ctx);
    assert.equal(created.status, 0, created.stderr);
    assert.deepEqual(iam.bodies, [{ email: "x@example.test" }]);
  } finally {
    await iam.close();
  }
});

test("the flags win over --body, --dry-run shows them and still redacts the password (C9, C11)", async () => {
  const ctx = await setup();
  const dryRun = await run([
    "iam", "users", "create", "--email", "x@example.test", "--password", "user-secret",
    "--body", JSON.stringify({ notifyUser: true, sendMail: true }),
    "--no-send-mail", "--no-notify-user", "--dry-run", "--json"
  ], ctx);
  assert.equal(dryRun.status, 0, dryRun.stderr);
  const output = JSON.parse(dryRun.stdout);
  assert.equal(output.request.sendMail, false);
  assert.equal(output.request.notifyUser, false);
  assert.equal(output.request.password, "***");
  assert.doesNotMatch(dryRun.stdout, /user-secret/);
});

test("iam users create help names both flags and what each one does (H11)", async () => {
  const ctx = await setup();
  const help = await run(["help", "iam", "users", "create"], ctx);
  assert.equal(help.status, 0, help.stderr);
  assert.match(help.stdout, /--no-send-mail: do not send the activation mail to a brand-new account \(it can be sent later\)/);
  assert.match(help.stdout, /--no-notify-user: do not notify an existing account that is added to the organization/);
});
