// blocks-cli#63: the IAM contract changes the CLI answers with typed failure codes. Each case
// drives the real CLI against a local node:http fake gateway answering the exact IAM bodies
// (blocks-iam IamController/MutationResult, AccessGrantErrors, MfaController).
import assert from "node:assert/strict";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import test from "node:test";

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");
process.env.BLOCKS_NO_UPDATE_CHECK = "1";
process.env.BLOCKS_NO_LINK_CHECK = "1";

const USER_ALREADY_MEMBER = {
  isSuccess: false,
  errors: { user_already_member: "This user is already a member of the organization. Change their roles with users/access." }
};
const DEFAULT_ORGANIZATION_REQUIRED = {
  isSuccess: false,
  errors: {
    Default_Organization_Required:
      "Deactivating or activating an account changes it in every organization, so it is only allowed from the default organization. Remove the user from your organization instead (users/revoke-access)."
  }
};
const ACCESS_GRANT_NOT_ALLOWED = { isSuccess: false, errors: { Access_Grant_Not_Allowed: "Access_Grant_Not_Allowed" } };

const DEFAULT_ORG_NEXT_STEP = (userId) =>
  "Activate/deactivate changes the account in every organization and is allowed only from the default organization. "
  + `To remove the user from your organization instead: blocks iam users access revoke ${userId} --organization-id <id>`;

test("iam users create: user_already_member is a typed failure and nothing else is called (H1, C9)", async () => {
  const { calls, result } = await runAgainst(
    ["iam", "users", "create", "--email", "jane@example.com", "--yes", "--json"],
    () => reply(400, USER_ALREADY_MEMBER)
  );

  assert.equal(result.status, 1);
  const error = JSON.parse(result.stderr);
  assert.equal(error.code, "user_already_member");
  assert.equal(
    error.nextStep,
    "This email is already a member of the organization. Look the user up with: blocks iam users exists jane@example.com --json, "
      + "then change their roles with: blocks iam users access grant <userId> --roles <a,b> [--organization-id <id>]"
  );
  assert.deepEqual(calls, ["POST /iam/v4/iam/users/create"]);
});

test("iam users activate/deactivate: Default_Organization_Required wins over the permission hint and is not retried (H2, C4, C11)", async () => {
  for (const [verb, extra] of [["activate", ["--reason", "back"]], ["deactivate", []]]) {
    const { calls, result } = await runAgainst(
      ["iam", "users", verb, "usr_1", ...extra, "--yes", "--json"],
      () => reply(403, DEFAULT_ORGANIZATION_REQUIRED)
    );

    assert.equal(result.status, 1, verb);
    const error = JSON.parse(result.stderr);
    assert.equal(error.code, "default_organization_required", verb);
    assert.equal(error.nextStep, DEFAULT_ORG_NEXT_STEP("usr_1"), verb);
    assert.deepEqual(calls, [`POST /iam/v4/iam/users/${verb}`], `${verb} must send exactly one request`);
  }
});

test("iam users access grant: Access_Grant_Not_Allowed maps to access_grant_not_allowed (H3)", async () => {
  const { calls, result } = await runAgainst(
    ["iam", "users", "access", "grant", "usr_1", "--roles", "admin", "--yes", "--json"],
    (request) => (request.method === "GET" ? { data: { itemId: "usr_1", roles: [] } } : reply(403, ACCESS_GRANT_NOT_ALLOWED))
  );

  assert.equal(result.status, 1);
  const error = JSON.parse(result.stderr);
  assert.equal(error.code, "access_grant_not_allowed");
  assert.equal(
    error.nextStep,
    "Your role may not grant these roles or permissions to this user. Ask an admin whose role is above the roles you are granting."
  );
  assert.deepEqual(calls, ["GET /iam/v4/iam/users/usr_1", "POST /iam/v4/iam/users/access"]);
});

test("a 403 with no known IAM error key names the split user permission of each command (H4, H5, H6)", async () => {
  const cases = [
    [["iam", "users", "create", "--email", "jane@example.com"], "create-users"],
    [["iam", "users", "update", "usr_1", "--first-name", "Jane"], "update-user-profiles"],
    [["iam", "users", "access", "grant", "usr_1", "--roles", "admin"], "manage-user-roles"],
    [["iam", "users", "access", "revoke", "usr_1"], "revoke-user-access"],
    [["iam", "users", "activate", "usr_1", "--reason", "back"], "activate-users"],
    [["iam", "users", "deactivate", "usr_1"], "deactivate-users"]
  ];

  for (const [args, permission] of cases) {
    // An empty 403 body, as the gateway's [ProtectedEndPoint] check answers it.
    const { result } = await runAgainst(
      [...args, "--yes", "--json"],
      (request) => (request.method === "GET" ? { data: { itemId: "usr_1", roles: [] } } : reply(403))
    );

    assert.equal(result.status, 1, args.join(" "));
    const error = JSON.parse(result.stderr);
    assert.equal(error.code, "permission_required", args.join(" "));
    assert.equal(error.message, `This account's role does not have the 'blocks-iam::iam::${permission}' permission.`);
  }
});

test("a 403 carrying another known IAM key is not reported as a missing permission (C4, C7)", async () => {
  // Create can be refused for the roles it would grant; the caller does hold create-users then.
  const { result } = await runAgainst(
    ["iam", "users", "create", "--email", "jane@example.com", "--roles", "admin", "--yes", "--json"],
    () => reply(403, ACCESS_GRANT_NOT_ALLOWED)
  );

  assert.equal(result.status, 1);
  const error = JSON.parse(result.stderr);
  assert.notEqual(error.code, "permission_required");
  assert.match(error.message, /^Blocks API 403 Forbidden: /);
});

test("an unmapped IAM failure keeps today's message byte-identical (C7, C8)", async () => {
  const body = { isSuccess: false, errors: { invalid_request: "At least one role is required." } };
  const { result } = await runAgainst(
    ["iam", "users", "create", "--email", "jane@example.com", "--yes", "--json"],
    () => reply(400, body)
  );

  assert.equal(result.status, 1);
  const error = JSON.parse(result.stderr);
  assert.equal(error.code, "command_failed");
  assert.equal(error.message, `Blocks API 400 Bad Request: ${JSON.stringify(body)}`);
});

test("mapped errors print only redacted body content (C5)", async () => {
  const body = {
    isSuccess: false,
    errors: { user_already_member: "already a member" },
    request: { password: "hunter2-secret", email: "jane@example.com" }
  };
  const { result } = await runAgainst(
    ["iam", "users", "create", "--email", "jane@example.com", "--password", "hunter2-secret", "--yes", "--json"],
    () => reply(400, body)
  );

  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stderr).code, "user_already_member");
  assert.doesNotMatch(result.stderr, /hunter2-secret/);
});

test("an unmapped failure that echoes a secret prints it redacted (C5)", async () => {
  const { result } = await runAgainst(
    ["iam", "users", "create", "--email", "jane@example.com", "--password", "hunter2-secret", "--yes", "--json"],
    () => reply(400, { isSuccess: false, request: { password: "hunter2-secret" } })
  );

  assert.equal(result.status, 1);
  const error = JSON.parse(result.stderr);
  assert.match(error.message, /"password":"\*\*\*"/);
  assert.doesNotMatch(result.stderr, /hunter2-secret/);
});

test("mfa totp commands map totp_unavailable in either the errors map or the error field (H10)", async () => {
  const NEXT = "TOTP is temporarily unavailable (the secret store could not be read). Retry later.";
  const cases = [
    [["mfa", "totp", "setup"], { errors: { totp_unavailable: "TOTP setup is not possible right now. Try again later." } }],
    [["mfa", "totp", "verify-setup", "123456"], { error: "totp_unavailable", error_description: "TOTP cannot be checked right now." }],
    [
      ["mfa", "verify", "mfa-1", "123456", "--auth-type", "1"],
      { valid: false, errors: { totp_unavailable: "TOTP cannot be checked right now. Try again or use another sign-in method." } }
    ]
  ];

  for (const [args, body] of cases) {
    const { result } = await runAgainst([...args, "--json"], () => reply(400, body));
    assert.equal(result.status, 1, args.join(" "));
    const error = JSON.parse(result.stderr);
    assert.equal(error.code, "totp_unavailable", args.join(" "));
    assert.equal(error.nextStep, NEXT);
  }

  // The composed enrollment runs totp setup first, so it stops with the same code.
  const { result } = await runAgainst(
    ["mfa", "totp", "enable", "--mfa-type", "1", "--code", "123456", "--yes", "--json"],
    () => reply(400, cases[0][1])
  );
  assert.equal(result.status, 1);
  assert.equal(JSON.parse(result.stderr.slice(result.stderr.indexOf("{"))).code, "totp_unavailable");
});

test("iam users access grant refuses an empty parsed list before any request (C3)", async () => {
  for (const flag of ["--roles", "--permissions"]) {
    for (const extra of [["--yes"], ["--dry-run"]]) {
      const { calls, result } = await runAgainst(
        ["iam", "users", "access", "grant", "usr_1", flag, ",", ...extra, "--json"],
        () => reply(500, { errorMessage: "no request expected" })
      );

      assert.equal(result.status, 1, `${flag} ${extra}`);
      const error = JSON.parse(result.stderr);
      assert.equal(error.code, "empty_list_flag");
      assert.equal(error.message, `${flag} parsed to an empty list.`);
      assert.equal(
        error.nextStep,
        "Pass the full set the user should end up with; to remove a user from the organization use: blocks iam users access revoke usr_1"
      );
      assert.deepEqual(calls, [], "no GET and no POST");
    }
  }
});

test("iam users access grant --dry-run states the empty-list rule (H11)", async () => {
  const { result } = await runAgainst(
    ["iam", "users", "access", "grant", "usr_1", "--roles", "editor", "--dry-run", "--json"],
    () => ({ data: { itemId: "usr_1", roles: ["admin"] } })
  );

  assert.equal(result.status, 0, result.stderr);
  const { replaces } = JSON.parse(result.stdout);
  assert.match(replaces, /non-empty roles\/permissions list replaces/);
  assert.match(replaces, /omitted one is kept/);
  assert.match(replaces, /empty one would clear it and is refused by the CLI/);
});

test("help for the user commands names the split permission and the IAM rules (H12)", async () => {
  const { cwd, configDir } = await makeWorkspace();
  const env = testEnv(configDir);
  const expectations = [
    [["iam", "users", "create"], [/blocks-iam::iam::create-users/, /user_already_member/, /access grant/]],
    [["iam", "users", "activate"], [/blocks-iam::iam::activate-users/, /default organization/, /access revoke/]],
    [["iam", "users", "deactivate"], [/blocks-iam::iam::deactivate-users/, /default organization/, /access revoke/]],
    [["iam", "users", "access", "grant"], [/blocks-iam::iam::manage-user-roles/, /empty_list_flag/]]
  ];

  for (const [command, patterns] of expectations) {
    const result = await runCli(["help", ...command], { cwd, env });
    assert.equal(result.status, 0, result.stderr);
    for (const pattern of patterns) assert.match(result.stdout, pattern, `${command.join(" ")}: ${pattern}`);
  }
});

async function runAgainst(args, handler) {
  const { cwd, configDir } = await makeWorkspace();
  const calls = [];
  const server = await startJsonServer((request, body) => {
    calls.push(`${request.method} ${request.url.split("?")[0]}`);
    return handler(request, body);
  });
  await writeProjectAuth(configDir, server.url);

  try {
    const result = await runCli(args, { cwd, env: testEnv(configDir) });
    return { calls, result };
  } finally {
    await new Promise((resolveClose) => server.close(resolveClose));
  }
}

async function makeWorkspace() {
  const base = await mkdtemp(join(tmpdir(), "blocks-iam-contract-"));
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(cwd, { recursive: true });
  await mkdir(configDir, { recursive: true });
  return { cwd, configDir };
}

// The fake gateway is the account's own API URL (no --api-url, so no redirect warning on
// stderr), and the account is not "default", whose profile always resolves to the real hosts.
// Tokens are fresh, so no command here refreshes.
async function writeProjectAuth(configDir, apiUrl) {
  await writeFile(join(configDir, "config.json"), `${JSON.stringify({
    activeAccount: "alpha",
    accounts: {
      alpha: {
        apiUrl,
        clientId: "client-id",
        oidcUrl: apiUrl,
        rootTenantId: "root-tenant",
        selectedProject: { tenantId: "project-tenant" }
      }
    }
  }, null, 2)}\n`);
  await writeFile(join(configDir, "tokens.json"), `${JSON.stringify({
    accounts: {
      alpha: {
        account: {
          accessToken: fakeJwt({ exp: inAnHour(), tenant_id: "root-tenant" }),
          accountTenant: "root-tenant",
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          refreshToken: "account-refresh-token",
          tokenType: "Bearer"
        },
        projects: {
          "project-tenant": {
            accessToken: fakeJwt({ exp: inAnHour(), tenant_id: "project-tenant" }),
            accountTenant: "root-tenant",
            expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
            refreshToken: "project-refresh-token",
            tokenType: "Bearer"
          }
        }
      }
    }
  }, null, 2)}\n`);
}

function inAnHour() {
  return Math.floor(Date.now() / 1000) + 3600;
}

function fakeJwt(payload) {
  const header = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.`;
}

function testEnv(configDir) {
  return { ...process.env, BLOCKS_CONFIG_DIR: configDir, BLOCKS_SECRET_STORE: "file" };
}

/** A non-2xx answer, with an optional JSON body (none: an empty body, as the gateway's 403). */
function reply(status, body) {
  return { __status: status, __body: body };
}

async function startJsonServer(handler) {
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const text = Buffer.concat(chunks).toString("utf8");
    const result = handler(request, text ? JSON.parse(text) : undefined);
    response.setHeader("connection", "close");

    if (result && typeof result === "object" && "__status" in result) {
      response.statusCode = result.__status;
      if (result.__body === undefined) {
        response.end();
        return;
      }
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify(result.__body));
      return;
    }

    response.setHeader("content-type", "application/json");
    response.end(JSON.stringify(result));
  });

  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const address = server.address();
  assert.ok(address && typeof address === "object");
  return {
    close: (callback) => {
      server.closeAllConnections();
      server.close(callback);
    },
    url: `http://127.0.0.1:${address.port}`
  };
}

function runCli(args, { cwd, env }) {
  return new Promise((resolveRun) => {
    const child = spawn(process.execPath, [bin, ...args], { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    const stdout = [];
    const stderr = [];
    const timer = setTimeout(() => child.kill("SIGTERM"), 20_000);

    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("close", (status, signal) => {
      clearTimeout(timer);
      resolveRun({
        signal,
        status,
        stderr: Buffer.concat(stderr).toString("utf8"),
        stdout: Buffer.concat(stdout).toString("utf8")
      });
    });
  });
}
