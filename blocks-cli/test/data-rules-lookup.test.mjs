import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

// Cross-schema (EXISTS_IN / NOT_EXISTS_IN) access rules: the offline shape checks in
// `data validate` and `data rules deploy`, and the verbatim pull/deploy round-trip.

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");
process.env.BLOCKS_NO_UPDATE_CHECK = "1";

const POLICY_CREATE = "/data/v4/data-access/policy/create";
const POLICY_UPDATE = "/data/v4/data-access/policy/update";
const SECURITY = "/data/v4/data-access/security/change";

async function makeWorkspace(rules) {
  const base = await mkdtemp(join(tmpdir(), "blocks-rules-lookup-"));
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(join(cwd, "blocks", "data", "schemas"), { recursive: true });
  await mkdir(configDir, { recursive: true });
  if (rules) await writeFile(join(cwd, "blocks", "data", "rules.json"), JSON.stringify(rules));
  return { cwd, configDir };
}

async function writeProjectAuth(configDir, apiUrl) {
  await writeFile(join(configDir, "config.json"), `${JSON.stringify({
    activeAccount: "alpha",
    accounts: {
      alpha: {
        apiUrl,
        clientId: "client-id",
        createdAt: "2026-01-01T00:00:00.000Z",
        oidcUrl: "https://iam.example.test",
        osUrl: apiUrl,
        rootTenantId: "alpha-root",
        scope: "openid profile offline_access",
        updatedAt: "2026-01-01T00:00:00.000Z",
        selectedProject: { tenantId: "target-project" }
      }
    }
  }, null, 2)}\n`);
  await writeFile(join(configDir, "tokens.json"), `${JSON.stringify({
    accounts: { alpha: { projects: { "target-project": { accessToken: "alpha-target-token", expiresAt: new Date(Date.now() + 3_600_000).toISOString() } } } }
  }, null, 2)}\n`);
}

function run(args, { cwd, configDir }) {
  const env = { ...process.env, BLOCKS_CONFIG_DIR: configDir, BLOCKS_SECRET_STORE: "file", BLOCKS_OPEN_BROWSER: "0" };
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

/**
 * A fake Data Gateway with two schemas and an optional stored policy per schema.
 * `refuseCreate` answers policy/create with the server's 400 refusal text.
 */
async function startServer({ policies = {}, refuseCreate } = {}) {
  const schemas = { Department: "schema-department", Employee: "schema-employee" };
  const state = { requests: [] };
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const bodyText = Buffer.concat(chunks).toString("utf8");
    const url = new URL(request.url, "http://127.0.0.1");
    const path = url.pathname;
    state.requests.push({ method: request.method, path, body: bodyText ? JSON.parse(bodyText) : undefined });

    let status = 200;
    let result;
    if (path === "/data/v4/schemas" && request.method === "GET") {
      const name = url.searchParams.get("SchemaName");
      const items = Object.entries(schemas)
        .filter(([schemaName]) => !name || schemaName === name)
        .map(([schemaName, id]) => ({ id, schemaName }));
      result = { data: { items, totalCount: items.length }, isSuccess: true };
    } else if (path === "/data/v4/data-access/policy/get" && request.method === "GET") {
      result = { data: policies[url.searchParams.get("schemaName")] ?? [], isSuccess: true };
    } else if (path === POLICY_CREATE && request.method === "POST" && refuseCreate) {
      status = 400;
      result = { isSuccess: false, message: refuseCreate };
    } else if ((path === POLICY_CREATE || path === POLICY_UPDATE) && request.method === "POST") {
      result = { data: { itemId: "policy-new" }, isSuccess: true };
    } else if (path === "/data/v4/schema-configurations/reload" && request.method === "POST") {
      result = { data: true, isSuccess: true };
    } else {
      status = 500;
      result = { errorMessage: `Unexpected ${request.method} ${path}` };
    }
    response.setHeader("connection", "close");
    response.setHeader("content-type", "application/json");
    response.statusCode = status;
    response.end(JSON.stringify(result));
  });
  await new Promise((resolveListen) => server.listen(0, "127.0.0.1", resolveListen));
  const { port } = server.address();
  return {
    state,
    close: () => new Promise((r) => { server.closeAllConnections(); server.close(r); }),
    url: `http://127.0.0.1:${port}`
  };
}

const ctx = (url) => ["--account", "alpha", "--project", "target-project", "--api-url", url, "--json"];
const writes = (state) => state.requests.filter((r) => [SECURITY, POLICY_CREATE, POLICY_UPDATE].includes(r.path));

/** A console-made allow policy: Employee rows whose DepartmentId exists in an active Department. */
const lookupPolicy = () => ({
  policyName: "dept-exists",
  schemaName: "Employee",
  isAllowPolicy: true,
  operation: 0,
  policyType: 0,
  priority: 1,
  fieldNames: [],
  ruleGroup: {
    logicalOperator: 0,
    rules: [{
      leftSource: 0,
      leftOperand: "DepartmentId",
      operator: "EXISTS_IN",
      reference: {
        schemaName: "Department",
        fieldName: "ItemId",
        filter: { logicalOperator: 0, rules: [{ leftOperand: "Active", operator: "EQUAL", staticValue: true }], nestedGroups: [] }
      }
    }],
    nestedGroups: [{ logicalOperator: 1, rules: [{ leftOperand: "Kind", operator: 16, reference: { schemaName: "Blocklist" } }], nestedGroups: [] }]
  }
});

const brokenRules = {
  security: [{ schemaName: "Employee", operation: 0, policyType: 0, accessLevel: 3, fieldNames: [] }],
  policies: [
    {
      policyName: "deny-x",
      schemaName: "Employee",
      isAllowPolicy: false,
      ruleGroup: { rules: [{ operator: "EXISTS_IN", reference: { schemaName: "Employee" } }] }
    },
    {
      policyName: "no-target",
      schemaName: "Employee",
      isAllowPolicy: true,
      ruleGroup: {
        rules: [{ operator: "LIKE" }],
        nestedGroups: [{ rules: [{ operator: "not_exists_in", reference: { fieldName: "" } }, { operator: 15 }] }]
      }
    }
  ]
};

const expectedProblems = [
  "policy 'deny-x': EXISTS_IN/NOT_EXISTS_IN cannot be used in a deny policy",
  "policy 'no-target': unknown operator 'LIKE'",
  "policy 'no-target': NOT_EXISTS_IN needs reference.schemaName",
  "policy 'no-target': NOT_EXISTS_IN reference.fieldName must be a non-empty field name when set",
  "policy 'no-target': EXISTS_IN needs reference.schemaName"
];

test("H9/C9: data validate reports ok for well-formed lookup rules and makes no network request", async () => {
  const server = await startServer();
  const { cwd, configDir } = await makeWorkspace({ policies: [lookupPolicy()] });
  try {
    await writeProjectAuth(configDir, server.url);
    const result = await run(["data", "validate", ...ctx(server.url)], { cwd, configDir });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout), { errors: [], ok: true, schemaCount: 0 });
    assert.equal(server.state.requests.length, 0);
  } finally {
    await server.close();
  }
});

test("C8/C9: data validate exits 1 listing each lookup-rule problem, offline", async () => {
  const server = await startServer();
  const { cwd, configDir } = await makeWorkspace(brokenRules);
  try {
    await writeProjectAuth(configDir, server.url);
    const result = await run(["data", "validate", ...ctx(server.url)], { cwd, configDir });
    assert.equal(result.status, 1);
    const output = JSON.parse(result.stdout);
    assert.equal(output.ok, false);
    assert.deepEqual([...output.errors].sort(), [...expectedProblems].sort());
    assert.equal(server.state.requests.length, 0);
  } finally {
    await server.close();
  }
});

test("operators are accepted by name in any case or as 0-16; anything else is unknown", async () => {
  const rules = {
    policies: [{
      policyName: "ops",
      ruleGroup: {
        rules: [
          { operator: "equal" }, { operator: 0 }, { operator: "Regex" }, { operator: 14 },
          { operator: "exists_in", reference: { schemaName: "Department" } },
          { operator: 17 }, { operator: -1 }, { operator: "IS NULL" }, { operator: 1.5 }
        ]
      }
    }]
  };
  const { cwd, configDir } = await makeWorkspace(rules);
  const result = await run(["data", "validate", "--json"], { cwd, configDir });
  assert.equal(result.status, 1);
  assert.deepEqual(JSON.parse(result.stdout).errors, [
    "policy 'ops': unknown operator '17'",
    "policy 'ops': unknown operator '-1'",
    "policy 'ops': unknown operator 'IS NULL'",
    "policy 'ops': unknown operator '1.5'"
  ]);
});

test("C8: data rules deploy refuses broken lookup rules before any write, also on --dry-run", async () => {
  const server = await startServer();
  const { cwd, configDir } = await makeWorkspace(brokenRules);
  try {
    await writeProjectAuth(configDir, server.url);
    for (const mode of ["--yes", "--dry-run"]) {
      const result = await run(["data", "rules", "deploy", mode, ...ctx(server.url)], { cwd, configDir });
      assert.notEqual(result.status, 0, mode);
      assert.match(result.stderr, /Rules validation failed:/, mode);
      for (const problem of expectedProblems) assert.ok(result.stderr.includes(problem), `${mode}: ${problem}`);
    }
    assert.equal(server.state.requests.length, 0, "nothing is read or written");
  } finally {
    await server.close();
  }
});

test("H10/C3: rules pull then deploy sends the lookup policy's ruleGroup verbatim", async () => {
  const stored = { ...lookupPolicy(), entityName: "Employee", itemId: "policy-1", schemaId: "schema-employee" };
  const server = await startServer({ policies: { Employee: [stored] } });
  const { cwd, configDir } = await makeWorkspace();
  try {
    await writeProjectAuth(configDir, server.url);
    const pulled = await run(["data", "rules", "pull", ...ctx(server.url)], { cwd, configDir });
    assert.equal(pulled.status, 0, pulled.stderr);
    const file = JSON.parse(await readFile(join(cwd, "blocks", "data", "rules.json"), "utf8"));
    assert.deepEqual(file.policies[0].ruleGroup, lookupPolicy().ruleGroup);

    const validated = await run(["data", "validate", "--json"], { cwd, configDir });
    assert.equal(validated.status, 0, validated.stdout);

    const deployed = await run(["data", "rules", "deploy", "--yes", ...ctx(server.url)], { cwd, configDir });
    assert.equal(deployed.status, 0, deployed.stderr);
    const [update] = server.state.requests.filter((r) => r.path === POLICY_UPDATE);
    assert.equal(update.body.itemId, "policy-1");
    assert.deepEqual(update.body.ruleGroup, stored.ruleGroup);
    assert.equal(server.state.requests.filter((r) => r.path === POLICY_CREATE).length, 0);
  } finally {
    await server.close();
  }
});

test("C11: a server refusal of a lookup rule shows the server's reason and is not retried", async () => {
  const reason = "A rule on a system schema can only look into system schemas.";
  const server = await startServer({ refuseCreate: reason });
  const { cwd, configDir } = await makeWorkspace({ policies: [lookupPolicy()] });
  try {
    await writeProjectAuth(configDir, server.url);
    const result = await run(["data", "rules", "deploy", "--yes", ...ctx(server.url)], { cwd, configDir });
    assert.notEqual(result.status, 0);
    assert.ok(result.stderr.includes(reason), result.stderr);
    assert.equal(server.state.requests.filter((r) => r.path === POLICY_CREATE).length, 1);
    assert.equal(writes(server.state).length, 1);
  } finally {
    await server.close();
  }
});
