import assert from "node:assert/strict";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { defaults, readConfig, resolveAccountProfile } from "../dist/lib/config.js";

// PR #61's host variables (kept by #91, A7), plus #91's per-field overrides of the resolved instance (spec 6.4, H13).
const VARS = [
  "BLOCKS_CLI_API_URL",
  "BLOCKS_CLI_OIDC_URL",
  "BLOCKS_CLI_OS_URL",
  "BLOCKS_CLI_ROOT_TENANT_ID",
  "BLOCKS_CLI_CLIENT_ID",
  "BLOCKS_CLI_INSTANCE",
  "BLOCKS_CONFIG_DIR"
];

async function withEnv(values, run) {
  const saved = Object.fromEntries(VARS.map((name) => [name, process.env[name]]));
  try {
    for (const name of VARS) {
      if (values[name] === undefined) delete process.env[name];
      else process.env[name] = values[name];
    }
    return await run();
  } finally {
    for (const name of VARS) {
      if (saved[name] === undefined) delete process.env[name];
      else process.env[name] = saved[name];
    }
  }
}

test("hosts keep today's defaults when the variables are unset", async () => {
  await withEnv({}, () => {
    const d = defaults();
    assert.equal(d.apiUrl, "https://api.seliseblocks.com");
    assert.equal(d.oidcUrl, "https://iam.seliseblocks.com");
    assert.equal(d.osUrl, "https://api.seliseblocks.com");
  });
});

test("an empty variable counts as unset", async () => {
  await withEnv({ BLOCKS_CLI_API_URL: "   " }, () => {
    assert.equal(defaults().apiUrl, "https://api.seliseblocks.com");
  });
});

test("each host is replaced by its variable when it is set", async () => {
  await withEnv(
    {
      BLOCKS_CLI_API_URL: "https://api.selfhost.example",
      BLOCKS_CLI_OIDC_URL: "https://iam.selfhost.example",
      BLOCKS_CLI_OS_URL: "https://os.selfhost.example"
    },
    () => {
      const d = defaults();
      assert.equal(d.apiUrl, "https://api.selfhost.example");
      assert.equal(d.oidcUrl, "https://iam.selfhost.example");
      assert.equal(d.osUrl, "https://os.selfhost.example");
    }
  );
});

test("H13: each BLOCKS_CLI_* variable overrides only its field of the resolved instance, and is never written to config", async () => {
  const dir = await mkdtemp(join(tmpdir(), "blocks-defaults-"));
  try {
    await writeFile(join(dir, "config.json"), JSON.stringify({
      configVersion: 2,
      activeInstance: "acme",
      activeAccount: "worker",
      builtInInstance: { lastAccount: "default" },
      accounts: { default: {}, worker: { instance: "acme" } },
      instances: {
        acme: {
          name: "acme", serviceVersion: "v4", apiBaseUrl: "https://api.acme.test", apiKey: "acmekey",
          iamBaseUrl: "https://iam.acme.test", osBaseUrl: "https://os.acme.test", clientId: "acme-cli",
          apiRouting: "gateway", source: "manual", createdAt: "2026-12-20T00:00:00.000Z", updatedAt: "2026-12-20T00:00:00.000Z"
        }
      }
    }));
    const resolved = (env) => withEnv({ BLOCKS_CONFIG_DIR: dir, ...env }, async () => (await resolveAccountProfile(await readConfig())).profile);

    const plain = await resolved({});
    assert.deepEqual([plain.apiUrl, plain.oidcUrl, plain.osUrl, plain.rootTenantId, plain.clientId], ["https://api.acme.test", "https://iam.acme.test", "https://os.acme.test", "acmekey", "acme-cli"]);

    const fields = [
      ["BLOCKS_CLI_API_URL", "apiUrl", "https://ci-api.acme.test"],
      ["BLOCKS_CLI_OIDC_URL", "oidcUrl", "https://ci-iam.acme.test"],
      ["BLOCKS_CLI_OS_URL", "osUrl", "https://ci-os.acme.test"],
      ["BLOCKS_CLI_ROOT_TENANT_ID", "rootTenantId", "ci-key"],
      ["BLOCKS_CLI_CLIENT_ID", "clientId", "ci-client"]
    ];
    for (const [variable, field, value] of fields) {
      const profile = await resolved({ [variable]: value });
      for (const [, other] of fields) assert.equal(profile[other], other === field ? value : plain[other], `${variable} -> ${other}`);
    }

    const stored = await withEnv({ BLOCKS_CONFIG_DIR: dir, BLOCKS_CLI_API_URL: "https://ci-api.acme.test" }, () => readConfig());
    assert.equal(stored.accounts.worker.apiUrl, "https://api.acme.test");
    assert.equal(stored.accounts.default.apiUrl, "https://api.seliseblocks.com");

    const cloud = await resolved({ BLOCKS_CLI_INSTANCE: "selise-cloud", BLOCKS_CLI_OS_URL: "https://os.selfhost.example" });
    assert.equal(cloud.apiUrl, "https://api.seliseblocks.com");
    assert.equal(cloud.osUrl, "https://os.selfhost.example");
  } finally {
    await rm(dir, { force: true, recursive: true });
  }
});
