// Mail per-organization support (blocks-cli#65): organization flags on mail configuration and
// template commands, and `mail config usage`. Runs the built CLI against a local fake of
// /os/v4/Mail/* and asserts the requests it sends and the output it prints.
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import test from "node:test";

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");
process.env.BLOCKS_NO_UPDATE_CHECK = "1";

// Makes the child believe it has a terminal, so confirmMutation shows its prompt and reads the
// answer from the piped stdin instead of refusing as non-interactive.
const FAKE_TTY = "data:text/javascript,process.stdin.isTTY=true;process.stdout.isTTY=true;";

const STORED = {
  itemId: "c1",
  name: "Sales",
  host: "old.host",
  port: 587,
  enableSSL: true,
  senderName: "Sales",
  senderAddress: "sales@example.test",
  senderUserName: "sales",
  isInbound: false,
  provider: 0,
  organizationId: "org-1",
  isOrganizationDefault: true
};

const STORED_INBOUND = { ...STORED, itemId: "in1", name: "Inbox", isInbound: true, isOrganizationDefault: false };

async function makeWorkspace(t) {
  const base = await mkdtemp(join(tmpdir(), "blocks-mail-org-test-"));
  t.after(() => rm(base, { recursive: true, force: true }));
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(cwd, { recursive: true });
  await mkdir(configDir, { recursive: true });
  return { cwd, configDir };
}

async function writeProjectAuth(configDir, apiUrl) {
  const profile = {
    apiUrl,
    clientId: "client-id",
    createdAt: "2026-01-01T00:00:00.000Z",
    oidcUrl: "https://iam.example.test",
    osUrl: apiUrl,
    rootTenantId: "alpha-root",
    scope: "openid profile offline_access",
    updatedAt: "2026-01-01T00:00:00.000Z",
    selectedProject: { tenantId: "target-project" }
  };
  await writeFile(join(configDir, "config.json"), `${JSON.stringify({ activeAccount: "alpha", accounts: { alpha: profile } }, null, 2)}\n`);
  await writeFile(join(configDir, "tokens.json"), `${JSON.stringify({
    accounts: { alpha: { projects: { "target-project": { accessToken: "alpha-target-token", expiresAt: new Date(Date.now() + 3_600_000).toISOString() } } } }
  }, null, 2)}\n`);
}

function run(args, { cwd, configDir, input, tty = false }) {
  return new Promise((resolveRun) => {
    const env = { ...process.env, BLOCKS_CONFIG_DIR: configDir, BLOCKS_SECRET_STORE: "file", BLOCKS_OPEN_BROWSER: "0" };
    const nodeArgs = tty ? ["--import", FAKE_TTY, bin, ...args] : [bin, ...args];
    const child = spawn(process.execPath, nodeArgs, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
    const stdout = [];
    const stderr = [];
    const timer = setTimeout(() => child.kill("SIGTERM"), 60_000);
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.stdin.end(input ?? "");
    child.on("close", (status) => {
      clearTimeout(timer);
      resolveRun({ status, stderr: Buffer.concat(stderr).toString("utf8"), stdout: Buffer.concat(stdout).toString("utf8") });
    });
  });
}

function sendJson(response, status, body) {
  response.statusCode = status;
  response.setHeader("content-type", "application/json");
  response.end(JSON.stringify(body));
}

/**
 * `usage` is the GetConfigurationUsage answer: a number for a success, "unknown" for the
 * provider's unknown-id 400, "error" for a 500. `saveError` makes Mail/Save refuse with that
 * field error map, as the provider's validation does.
 */
async function startMailServer(t, { usage = 3, saveError = null } = {}) {
  const requests = [];
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const url = new URL(request.url, "http://localhost");
    const bodyText = Buffer.concat(chunks).toString("utf8");
    requests.push({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), body: bodyText ? JSON.parse(bodyText) : undefined });

    switch (`${request.method} ${url.pathname}`) {
      case "GET /os/v4/Mail/Gets":
        return sendJson(response, 200, [STORED, STORED_INBOUND]);
      case "POST /os/v4/Mail/Save":
        return saveError ? sendJson(response, 400, { isSuccess: false, errors: saveError }) : sendJson(response, 200, { isSuccess: true });
      case "POST /os/v4/Mail/SaveTemplate":
        return sendJson(response, 200, { isSuccess: true, itemId: "t1" });
      case "GET /os/v4/Mail/GetTemplates":
        return sendJson(response, 200, { totalCount: 1, data: [{ itemId: "t1", organizationId: "org-1" }] });
      case "GET /os/v4/Mail/GetConfigurationUsage":
        if (usage === "unknown-with-message") return sendJson(response, 400, { message: "Validation failed", errors: { ConfigurationId: "Mail configuration not found" } });
        if (usage === "unknown") return sendJson(response, 400, { isSuccess: false, errors: { ConfigurationId: "Mail configuration not found" } });
        if (usage === "error") return sendJson(response, 500, { message: "boom" });
        return sendJson(response, 200, { isSuccess: true, templateCount: usage });
      case "DELETE /os/v4/Mail/Delete":
        return sendJson(response, 200, { isSuccess: true });
      default:
        return sendJson(response, 404, { message: "not found" });
    }
  });
  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  t.after(() => new Promise((resolveClose) => server.close(resolveClose)));
  return { apiUrl: `http://127.0.0.1:${server.address().port}`, requests };
}

async function setup(t, serverOptions) {
  const ws = await makeWorkspace(t);
  const server = await startMailServer(t, serverOptions);
  await writeProjectAuth(ws.configDir, server.apiUrl);
  return { ...ws, ...server };
}

// No --provider: it works, but the catalog misses it (enumFlag is not a reader the generator
// knows), so the CLI also prints an unrelated unknown-flag warning on stderr.
const NEW_CONFIG = [
  "--name", "Sales", "--host", "email-smtp.example.test", "--port", "587",
  "--sender-address", "s@example.test", "--sender-name", "Sales", "--account-password", "hunter2-secret"
];

test("config save sends organizationId and isOrganizationDefault, redacted in the dry-run (H1, H2, H10, C9)", async (t) => {
  const ctx = await setup(t);
  const result = await run(
    ["mail", "config", "save", ...NEW_CONFIG, "--organization-id", "org-1", "--organization-default", "--dry-run", "--json"],
    ctx
  );
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.equal(out.endpoint, "/os/v4/Mail/Save");
  assert.equal(out.request.organizationId, "org-1");
  assert.equal(out.request.isOrganizationDefault, true);
  assert.notEqual(out.request.accountPassword, "hunter2-secret");
  assert.doesNotMatch(result.stdout, /hunter2-secret/);
  assert.equal(ctx.requests.length, 0, "a new configuration's dry-run stays offline");
});

test("config save sends the organization fields on a real save (H1, H2)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "save", ...NEW_CONFIG, "--organization-id", "org-1", "--organization-default=false", "--yes", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  const save = ctx.requests.find((request) => request.path === "/os/v4/Mail/Save");
  assert.equal(save.body.organizationId, "org-1");
  assert.equal(save.body.isOrganizationDefault, false);
});

test("config save --organization-default=false sends false (H2)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "save", ...NEW_CONFIG, "--organization-default=false", "--dry-run", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(JSON.parse(result.stdout).request.isOrganizationDefault, false);
});

test("config save without the new flags sends neither field (C2)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "save", ...NEW_CONFIG, "--yes", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  const save = ctx.requests.find((request) => request.path === "/os/v4/Mail/Save");
  assert.deepEqual(save.body, {
    accountPassword: "hunter2-secret",
    configurationName: "Sales",
    host: "email-smtp.example.test",
    port: 587,
    senderAddress: "s@example.test",
    senderName: "Sales"
  });
});

test("config save flags win over the same fields in --body (H9)", async (t) => {
  const ctx = await setup(t);
  const body = JSON.stringify({ organizationId: "from-body", isOrganizationDefault: true });
  const result = await run(
    ["mail", "config", "save", ...NEW_CONFIG, "--body", body, "--organization-id", "org-2", "--organization-default=false", "--dry-run", "--json"],
    ctx
  );
  assert.equal(result.status, 0, result.stderr);
  const request = JSON.parse(result.stdout).request;
  assert.equal(request.organizationId, "org-2");
  assert.equal(request.isOrganizationDefault, false);
});

test("config save update does not carry the stored organization fields (C3)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "save", "--configuration-id", "c1", "--host", "new.host", "--dry-run", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  const request = JSON.parse(result.stdout).request;
  assert.equal(request.host, "new.host");
  assert.equal(request.configurationName, "Sales");
  assert.equal(request.isInbound, false);
  assert.equal("organizationId" in request, false);
  assert.equal("isOrganizationDefault" in request, false);
});

test("config save refuses an inbound organization default before any request (C4)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "save", "--configuration-id", "c1", "--inbound", "--organization-default", "--yes", "--json"], ctx);
  assert.equal(result.status, 1);
  const error = JSON.parse(result.stderr);
  assert.equal(error.code, "inbound_organization_default");
  assert.equal(error.message, "An inbound configuration can't be the organization default");
  assert.equal(ctx.requests.length, 0);
});

test("config save refuses an inbound organization default from --body too (C4)", async (t) => {
  const ctx = await setup(t);
  const result = await run(
    ["mail", "config", "save", ...NEW_CONFIG, "--body", JSON.stringify({ isInbound: true, isOrganizationDefault: true }), "--dry-run", "--json"],
    ctx
  );
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stderr).code, "inbound_organization_default");
  assert.equal(ctx.requests.length, 0);
});

test("config save refuses marking a stored inbound configuration as the organization default, without saving (C4)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "save", "--configuration-id", "in1", "--organization-default", "--yes", "--json"], ctx);
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stderr).code, "inbound_organization_default");
  assert.equal(ctx.requests.some((request) => request.path === "/os/v4/Mail/Save"), false);
});

for (const message of ["Organization not found", "A configuration's organization can't be changed"]) {
  test(`config save shows the server's '${message}' refusal and exits 1 without retrying (C8)`, async (t) => {
    const ctx = await setup(t, { saveError: { OrganizationId: message } });
    const result = await run(["mail", "config", "save", "--configuration-id", "c1", "--organization-id", "default", "--yes"], ctx);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Blocks API 400/);
    assert.ok(result.stderr.includes(message), result.stderr);
    assert.equal(ctx.requests.filter((request) => request.path === "/os/v4/Mail/Save").length, 1);
  });
}

test("config list sends OrganizationId and prints the server list unchanged (H3)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "list", "--organization-id", "org-1", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(ctx.requests[0].query, { OrganizationId: "org-1" });
  assert.deepEqual(JSON.parse(result.stdout), [STORED, STORED_INBOUND]);
});

test("config list without --organization-id sends no OrganizationId (C1)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "list", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(ctx.requests[0].query, {});
});

test("template save sends organizationId, in the dry-run exactly as sent (H4, H9, H10)", async (t) => {
  const ctx = await setup(t);
  const flags = ["--configuration-id", "c1", "--name", "Welcome", "--language", "en-US", "--subject", "Hi", "--organization-id", "org-1"];
  const dry = await run(["mail", "template", "save", ...flags, "--body", JSON.stringify({ organizationId: "from-body" }), "--dry-run", "--json"], ctx);
  assert.equal(dry.status, 0, dry.stderr);
  assert.equal(JSON.parse(dry.stdout).request.organizationId, "org-1");
  assert.equal(ctx.requests.length, 0);

  const real = await run(["mail", "template", "save", ...flags, "--yes", "--json"], ctx);
  assert.equal(real.status, 0, real.stderr);
  assert.equal(ctx.requests[0].path, "/os/v4/Mail/SaveTemplate");
  assert.equal(ctx.requests[0].body.organizationId, "org-1");
});

test("template save without --organization-id sends no organizationId (C2)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "template", "save", "--configuration-id", "c1", "--name", "Welcome", "--yes", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(ctx.requests[0].body, { mailConfigurationId: "c1", name: "Welcome" });
});

test("template list sends OrganizationId with the paging and filter queries (H5)", async (t) => {
  const ctx = await setup(t);
  const result = await run(
    ["mail", "template", "list", "--organization-id", "org-1", "--configuration-id", "c1", "--language", "en-US", "--search", "wel", "--json"],
    ctx
  );
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(ctx.requests[0].query, {
    Language: "en-US",
    MailConfigurationId: "c1",
    OrganizationId: "org-1",
    PageNumber: "1",
    PageSize: "20",
    SearchKey: "wel"
  });
});

test("template list without --organization-id sends no OrganizationId", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "template", "list", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.equal("OrganizationId" in ctx.requests[0].query, false);
});

test("config usage prints the template count (H6)", async (t) => {
  const ctx = await setup(t, { usage: 3 });
  const result = await run(["mail", "config", "usage", "c1"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), "3 template(s) use mail configuration 'c1'.");
  assert.equal(ctx.requests[0].method, "GET");
  assert.equal(ctx.requests[0].path, "/os/v4/Mail/GetConfigurationUsage");
  assert.deepEqual(ctx.requests[0].query, { ConfigurationId: "c1" });
});

test("config usage --id --json prints the server response (H6)", async (t) => {
  const ctx = await setup(t, { usage: 0 });
  const result = await run(["mail", "config", "usage", "--id", "c1", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { isSuccess: true, templateCount: 0 });
});

test("config usage maps the unknown-id 400 to mail_configuration_not_found (C5)", async (t) => {
  const ctx = await setup(t, { usage: "unknown" });
  const json = await run(["mail", "config", "usage", "nope", "--json"], ctx);
  assert.equal(json.status, 1);
  const error = JSON.parse(json.stderr);
  assert.equal(error.code, "mail_configuration_not_found");
  assert.equal(error.message, "No mail configuration 'nope' in this project");
  assert.match(error.nextStep, /blocks mail config list/);

  const human = await run(["mail", "config", "usage", "nope"], ctx);
  assert.equal(human.status, 1);
  assert.match(human.stderr, /No mail configuration 'nope' in this project/);
  assert.match(human.stderr, /Next: .*blocks mail config list/);
});

test("config usage maps the unknown-id 400 when the body also carries a message (C5)", async (t) => {
  const ctx = await setup(t, { usage: "unknown-with-message" });
  const result = await run(["mail", "config", "usage", "nope", "--json"], ctx);
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stderr).code, "mail_configuration_not_found");
});

test("config delete without --yes and without a terminal refuses before any request", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "delete", "c1"], ctx);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Confirmation required in non-interactive mode/);
  assert.equal(ctx.requests.length, 0);
});

test("config usage passes other failures through unchanged", async (t) => {
  const ctx = await setup(t, { usage: "error" });
  const result = await run(["mail", "config", "usage", "c1", "--json"], ctx);
  assert.equal(result.status, 1);
  assert.match(JSON.parse(result.stderr).message, /Blocks API 500/);
});

test("config usage without an id fails before any request (C10)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "usage", "--json"], ctx);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Missing --id/);
  assert.equal(ctx.requests.length, 0);
});

test("config delete names the template count in the prompt (H7)", async (t) => {
  const ctx = await setup(t, { usage: 3 });
  const result = await run(["mail", "config", "delete", "c1"], { ...ctx, tty: true, input: "no\n" });
  assert.equal(result.status, 1);
  assert.match(result.stdout, /Delete mail configuration 'c1'\. 3 template\(s\) still name it\. Type 'yes' to continue: /);
  assert.match(result.stderr, /Cancelled\./);
  assert.deepEqual(ctx.requests.map((request) => request.path), ["/os/v4/Mail/GetConfigurationUsage"]);
});

test("config delete keeps today's prompt when no template names the configuration", async (t) => {
  const ctx = await setup(t, { usage: 0 });
  const result = await run(["mail", "config", "delete", "c1", "--json"], { ...ctx, tty: true, input: "yes\n" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Delete mail configuration 'c1'\. Type 'yes' to continue: /);
  assert.doesNotMatch(result.stdout, /still name it/);
  assert.equal(JSON.parse(result.stdout.slice(result.stdout.indexOf("{"))).templateCount, 0);
});

test("config delete --yes adds templateCount to the output (H8)", async (t) => {
  const ctx = await setup(t, { usage: 2 });
  const result = await run(["mail", "config", "delete", "c1", "--yes", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { isSuccess: true, templateCount: 2 });
  assert.deepEqual(ctx.requests.map((request) => `${request.method} ${request.path}`), ["GET /os/v4/Mail/GetConfigurationUsage", "DELETE /os/v4/Mail/Delete"]);
  assert.deepEqual(ctx.requests[1].query, { ConfigurationId: "c1" });
});

for (const usage of ["unknown", "error"]) {
  test(`config delete continues as today when the usage read fails (${usage}) (C7)`, async (t) => {
    const ctx = await setup(t, { usage });
    const result = await run(["mail", "config", "delete", "c1", "--yes", "--json"], ctx);
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { isSuccess: true });
    assert.equal(ctx.requests.at(-1).path, "/os/v4/Mail/Delete");

    const prompted = await run(["mail", "config", "delete", "c1"], { ...ctx, tty: true, input: "no\n" });
    assert.match(prompted.stdout, /Delete mail configuration 'c1'\. Type 'yes' to continue: /);
  });
}

test("config delete --dry-run makes no request (C6)", async (t) => {
  const ctx = await setup(t);
  const result = await run(["mail", "config", "delete", "c1", "--dry-run", "--json"], ctx);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), { dryRun: true, endpoint: "/os/v4/Mail/Delete", query: { ConfigurationId: "c1" } });
  assert.equal(ctx.requests.length, 0);
});

test("help describes the new flags, the Default organization and the permission (H11)", async (t) => {
  const ctx = await setup(t);
  const usage = JSON.parse((await run(["help", "mail", "config", "usage", "--json"], ctx)).stdout);
  assert.ok(usage.flags.includes("id"), JSON.stringify(usage));
  assert.match(JSON.stringify(usage), /blocks-os::mail::gets/);

  const permissions = {
    "config save": "blocks-os::mail::save",
    "config list": "blocks-os::mail::gets",
    "template save": "blocks-os::mail-template::save",
    "template list": "blocks-os::mail-template::gets"
  };
  for (const [command, permission] of Object.entries(permissions)) {
    const entry = JSON.parse((await run(["help", "mail", ...command.split(" "), "--json"], ctx)).stdout);
    assert.ok(entry.flags.includes("organization-id"), `${command}: ${JSON.stringify(entry.flags)}`);
    assert.match(JSON.stringify(entry), /Default organization/, command);
    assert.ok(JSON.stringify(entry).includes(permission), command);
  }
  const save = JSON.parse((await run(["help", "mail", "config", "save", "--json"], ctx)).stdout);
  assert.ok(save.flags.includes("organization-default"));
  const remove = JSON.parse((await run(["help", "mail", "config", "delete", "--json"], ctx)).stdout);
  assert.match(JSON.stringify(remove), /template/);
});
