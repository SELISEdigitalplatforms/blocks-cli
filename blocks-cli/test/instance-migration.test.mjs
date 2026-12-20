import assert from "node:assert/strict";
import { chmod, mkdir, mkdtemp, readFile, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { readConfig, resolveAccountProfile, writeConfig } from "../dist/lib/config.js";

// First run on a pre-instance config (#91, spec 6.7, A5). In-process with an isolated BLOCKS_CONFIG_DIR; nothing
// here makes a request.

const tempDirs = [];
const savedConfigDir = process.env.BLOCKS_CONFIG_DIR;
test.after(async () => {
  if (savedConfigDir === undefined) delete process.env.BLOCKS_CONFIG_DIR;
  else process.env.BLOCKS_CONFIG_DIR = savedConfigDir;
  await Promise.all(tempDirs.map((dir) => { return chmod(dir, 0o700).catch(() => undefined).then(() => rm(dir, { force: true, recursive: true })); }));
});

const DEFAULTS = {
  apiUrl: "https://api.seliseblocks.com",
  clientId: "4a633b13-1108-4fbf-84fd-b196c9dcdee2",
  oidcUrl: "https://iam.seliseblocks.com",
  osUrl: "https://api.seliseblocks.com",
  rootTenantId: "d7e5554c758541db8a18694b64ef423d",
  scope: "openid profile offline_access",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z"
};

const V1 = {
  activeAccount: "dev2",
  accounts: {
    default: { ...DEFAULTS, selectedProject: { tenantId: "cloud-project" } },
    work: { ...DEFAULTS },
    dev2: {
      ...DEFAULTS,
      apiUrl: "https://dev-api.blocksdevelopers.com",
      oidcUrl: "https://dev-iam.blocksdevelopers.com",
      osUrl: "https://dev-api.blocksdevelopers.com",
      rootTenantId: "f080a1bea04280a72149fd689d50a48c",
      clientId: "dev-client",
      selectedProject: { tenantId: "dev-project" }
    },
    "Odd_Name": { ...DEFAULTS, apiUrl: "https://api.other.test" }
  }
};

async function configDir(contents) {
  const dir = await mkdtemp(join(tmpdir(), "blocks-migration-"));
  tempDirs.push(dir);
  process.env.BLOCKS_CONFIG_DIR = dir;
  if (contents !== undefined) await writeFile(join(dir, "config.json"), typeof contents === "string" ? contents : `${JSON.stringify(contents, null, 2)}\n`);
  return dir;
}

test("H12, C14: backup, default-valued accounts on selise-cloud, migrated-<account> for the rest, legacy fields kept", async () => {
  const dir = await configDir(V1);
  const original = await readFile(join(dir, "config.json"), "utf8");
  await writeFile(join(dir, "tokens.json"), '{"accounts":{"dev2":{"account":{"accessToken":"t","refreshToken":"r"}}}}\n');

  const config = await readConfig();
  assert.equal(await readFile(join(dir, "config.v1.bak.json"), "utf8"), original);
  assert.equal((await stat(join(dir, "config.v1.bak.json"))).mode & 0o777, 0o600);

  const saved = JSON.parse(await readFile(join(dir, "config.json"), "utf8"));
  assert.deepEqual(saved, JSON.parse(JSON.stringify(config)));
  assert.equal(saved.configVersion, 2);
  assert.equal(saved.accounts.default.instance, "selise-cloud");
  assert.equal(saved.accounts.work.instance, "selise-cloud");
  assert.equal(saved.accounts.dev2.instance, "migrated-dev2");
  assert.equal(saved.accounts.Odd_Name.instance, "migrated-odd-name");
  assert.equal(saved.activeInstance, "migrated-dev2", "activeInstance = the active account's instance");
  assert.equal(saved.accounts.default.selectedProject.tenantId, "cloud-project");
  assert.equal(saved.accounts.dev2.selectedProject.tenantId, "dev-project");

  const record = saved.instances["migrated-dev2"];
  assert.deepEqual(
    (({ name, apiBaseUrl, apiKey, iamBaseUrl, osBaseUrl, clientId, apiRouting, source, platformVersion, lastAccount }) =>
      ({ name, apiBaseUrl, apiKey, iamBaseUrl, osBaseUrl, clientId, apiRouting, source, platformVersion, lastAccount }))(record),
    {
      name: "migrated-dev2",
      apiBaseUrl: "https://dev-api.blocksdevelopers.com",
      apiKey: "f080a1bea04280a72149fd689d50a48c",
      iamBaseUrl: "https://dev-iam.blocksdevelopers.com",
      osBaseUrl: "https://dev-api.blocksdevelopers.com",
      clientId: "dev-client",
      apiRouting: "gateway",
      source: "migrated",
      platformVersion: undefined,
      lastAccount: "dev2"
    }
  );

  // C14: an older CLI reads only the legacy fields; they are unchanged.
  for (const name of Object.keys(V1.accounts)) {
    for (const field of ["apiUrl", "oidcUrl", "osUrl", "clientId", "rootTenantId"]) {
      assert.equal(saved.accounts[name][field], V1.accounts[name][field], `${name}.${field}`);
    }
  }
  assert.equal(await readFile(join(dir, "tokens.json"), "utf8"), '{"accounts":{"dev2":{"account":{"accessToken":"t","refreshToken":"r"}}}}\n', "tokens untouched");

  // Example 5: '--account dev2' still reaches the same hosts.
  const { profile, instance } = await resolveAccountProfile(config, "dev2");
  assert.equal(instance, "migrated-dev2");
  assert.equal(profile.apiUrl, "https://dev-api.blocksdevelopers.com");
  assert.equal(profile.oidcUrl, "https://dev-iam.blocksdevelopers.com");
  assert.equal(profile.rootTenantId, "f080a1bea04280a72149fd689d50a48c");
  assert.equal(profile.clientId, "dev-client");
  const cloud = await resolveAccountProfile(config, "work");
  assert.equal(cloud.instance, "selise-cloud");
  assert.equal(cloud.profile.apiUrl, "https://api.seliseblocks.com");
});

test("H12, C13: a second run changes nothing (idempotent)", async () => {
  const dir = await configDir(V1);
  await readConfig();
  const first = await readFile(join(dir, "config.json"), "utf8");
  const backup = await readFile(join(dir, "config.v1.bak.json"), "utf8");
  await readConfig();
  await writeConfig(await readConfig());
  assert.equal(await readFile(join(dir, "config.json"), "utf8"), first);
  assert.equal(await readFile(join(dir, "config.v1.bak.json"), "utf8"), backup);
});

test("C13: when the backup or the new config cannot be written, config.json stays byte-for-byte and config_migration_failed names the path", { skip: process.getuid?.() === 0 ? "root ignores directory permissions" : false }, async () => {
  const dir = await configDir(V1);
  const original = await readFile(join(dir, "config.json"), "utf8");
  await chmod(dir, 0o500);
  try {
    await assert.rejects(readConfig(), (error) => {
      assert.equal(error.code, "config_migration_failed");
      assert.match(error.message, new RegExp(join(dir, "config.json").replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
      return true;
    });
  } finally {
    await chmod(dir, 0o700);
  }
  assert.equal(await readFile(join(dir, "config.json"), "utf8"), original);
  assert.deepEqual((await readdir(dir)).sort(), ["config.json"]);
});

test("C13: a backup that cannot be written (its path is a directory) leaves config.json unchanged", async () => {
  const dir = await configDir(V1);
  const original = await readFile(join(dir, "config.json"), "utf8");
  // The backup path is a directory, so the backup write fails whatever the user's privileges.
  await mkdir(join(dir, "config.v1.bak.json"));
  await assert.rejects(readConfig(), (error) => error.code === "config_migration_failed" && error.message.includes(join(dir, "config.json")));
  assert.equal(await readFile(join(dir, "config.json"), "utf8"), original);
  assert.deepEqual((await readdir(dir)).sort(), ["config.json", "config.v1.bak.json"]);
});

test("A config an older CLI rewrote (instances dropped, bindings kept) is rebuilt without losing an account", async () => {
  const dir = await configDir({
    activeAccount: "e2e",
    accounts: {
      default: { ...DEFAULTS },
      e2e: { ...DEFAULTS, apiUrl: "https://dev-api.blocksdevelopers.com", rootTenantId: "devkey", clientId: "dev-cli", instance: "dev" }
    }
  });
  const config = await readConfig();
  assert.equal(config.accounts.e2e.instance, "dev", "the name the account carried is kept");
  assert.equal(config.instances.dev.apiKey, "devkey");
  assert.equal(config.activeInstance, "dev");
  assert.ok(JSON.parse(await readFile(join(dir, "config.v1.bak.json"), "utf8")).accounts.e2e);
});

test("H1: no config file means the built-in instance and the default account, and nothing is written", async () => {
  const dir = await configDir();
  const config = await readConfig();
  assert.equal(config.activeInstance, "selise-cloud");
  assert.equal(config.accounts.default.instance, "selise-cloud");
  assert.deepEqual(await readdir(dir), []);
});
