import { randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { homedir, platform } from "node:os";
import { dirname, join } from "node:path";
import { CliActionableError } from "./errors.js";
import { resolveInstance, instanceOverrides } from "./instances.js";
import { isInteractive, selectFromList } from "./prompt.js";

export type AccountProfile = {
  apiUrl: string;
  clientId: string;
  createdAt: string;
  /** The instance this account belongs to; its tokens are only ever sent to that instance's hosts. */
  instance?: string;
  oidcUrl: string;
  osUrl: string;
  rootTenantId?: string;
  selectedProject?: BlocksProjectSelection;
  scope: string;
  updatedAt: string;
};

export type TokenSet = {
  accessToken: string;
  accountTenant?: string;
  expiresAt?: string;
  idToken?: string;
  refreshToken?: string;
  refreshTokenExpiresAt?: string;
  scope?: string;
  tokenType?: string;
};

export type BlocksProjectSelection = {
  appDomain?: string;
  name?: string;
  tenantId: string;
};

/** A Blocks deployment the CLI can sign in to. Field names follow the browser extension's SavedEnvironment. */
export type InstanceRecord = {
  name: string;
  displayName?: string;
  serviceVersion: "v4";
  apiBaseUrl: string;
  /** X-Blocks-Key: the instance's root tenant ID. */
  apiKey: string;
  iamBaseUrl: string;
  osBaseUrl: string;
  /** The CLI device-flow client. */
  clientId: string;
  scope?: string;
  apiRouting: "gateway";
  platformVersion?: string;
  source: "built-in" | "discovery" | "runtime-config" | "manual" | "import" | "migrated";
  discoveryUrl?: string;
  discoveredAt?: string;
  lastAccount?: string;
  createdAt: string;
  updatedAt: string;
};

export type BlocksCliConfig = {
  configVersion?: number;
  activeInstance?: string;
  activeAccount?: string;
  accounts: Record<string, AccountProfile>;
  /** Custom instances only; the built-in instance is never stored here. */
  instances?: Record<string, InstanceRecord>;
  /** State the built-in instance keeps across 'blocks instance use' (it has no record of its own). */
  builtInInstance?: { lastAccount?: string };
  /** Accepted for metadata-only migration from the pre-account-scoped format. */
  selectedProject?: BlocksProjectSelection;
};

export const CONFIG_VERSION = 2;
export const BUILT_IN_INSTANCE = "selise-cloud";

const BAD_GATEWAY_OS_URL = "https://os.seliseblocks.com";
const DEFAULT_API_URL = "https://api.seliseblocks.com";
const DEFAULT_CONSOLE_URL = "https://os.seliseblocks.com";
const DEFAULT_OS_CLIENT_ID = "4a633b13-1108-4fbf-84fd-b196c9dcdee2";
const DEFAULT_OIDC_URL = "https://iam.seliseblocks.com";
const DEFAULT_OS_URL = "https://api.seliseblocks.com";
const DEFAULT_PROFILE_TIMESTAMP = "2026-01-01T00:00:00.000Z";
const DEFAULT_ROOT_TENANT_ID = "d7e5554c758541db8a18694b64ef423d";
const DEFAULT_SCOPE = "openid profile offline_access";

// Each host is a setting: with the variable unset, the value is the compiled default (same names as PR #61).
export function defaults(): { apiUrl: string; osClientId: string; oidcUrl: string; osUrl: string; rootTenantId: string; scope: string } {
  return {
    apiUrl: nonEmptyEnv("BLOCKS_CLI_API_URL") ?? DEFAULT_API_URL,
    osClientId: DEFAULT_OS_CLIENT_ID,
    oidcUrl: nonEmptyEnv("BLOCKS_CLI_OIDC_URL") ?? DEFAULT_OIDC_URL,
    osUrl: nonEmptyEnv("BLOCKS_CLI_OS_URL") ?? DEFAULT_OS_URL,
    rootTenantId: DEFAULT_ROOT_TENANT_ID,
    scope: DEFAULT_SCOPE
  };
}

/** The built-in SELISE cloud instance, from the compiled values only (environment overrides are applied at resolution). */
export function builtInInstance(): InstanceRecord {
  return {
    name: BUILT_IN_INSTANCE,
    displayName: "SELISE Blocks",
    serviceVersion: "v4",
    apiBaseUrl: DEFAULT_API_URL,
    apiKey: DEFAULT_ROOT_TENANT_ID,
    iamBaseUrl: DEFAULT_OIDC_URL,
    osBaseUrl: DEFAULT_CONSOLE_URL,
    clientId: DEFAULT_OS_CLIENT_ID,
    scope: DEFAULT_SCOPE,
    apiRouting: "gateway",
    source: "built-in",
    createdAt: DEFAULT_PROFILE_TIMESTAMP,
    updatedAt: DEFAULT_PROFILE_TIMESTAMP
  };
}

/** True for the SELISE cloud hosts, where discovery may fall back to the compiled CLI client ID. */
export function isBuiltInHost(hostname: string): boolean {
  return [DEFAULT_API_URL, DEFAULT_OIDC_URL, DEFAULT_CONSOLE_URL].some((url) => new URL(url).hostname === hostname.toLowerCase());
}

export function configDir(): string {
  const override = nonEmptyEnv("BLOCKS_CONFIG_DIR");
  if (override) return override;

  if (platform() === "win32") {
    return join(nonEmptyEnv("APPDATA") ?? join(homedir(), "AppData", "Roaming"), "seliseblocks", "cli");
  }

  if (platform() === "darwin") {
    return join(homedir(), "Library", "Application Support", "seliseblocks", "cli");
  }

  return join(nonEmptyEnv("XDG_CONFIG_HOME") ?? join(homedir(), ".config"), "seliseblocks", "cli");
}

export function configPath(): string {
  return join(configDir(), "config.json");
}

export async function readConfig(): Promise<BlocksCliConfig> {
  let text: string;
  try {
    text = await readFile(configPath(), "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return defaultConfig();
    }

    throw error;
  }

  const raw = JSON.parse(text) as Partial<BlocksCliConfig>;
  const config = normalizeConfig(raw);
  if (typeof raw.configVersion !== "number") await writeMigratedConfig(text, config);
  return config;
}

export async function writeConfig(config: BlocksCliConfig): Promise<void> {
  const path = configPath();
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, `${JSON.stringify(normalizeConfig(config), null, 2)}\n`, { mode: 0o600 });
}

/**
 * First run on a pre-instance config (no configVersion): keep the old file as config.v1.bak.json, then replace
 * config.json in one rename, so a failure at either step leaves config.json exactly as it was.
 */
async function writeMigratedConfig(originalText: string, config: BlocksCliConfig): Promise<void> {
  const path = configPath();
  const backup = join(dirname(path), "config.v1.bak.json");
  // Unique per call: one process may read (and so migrate) the config from two concurrent paths.
  const temporary = `${path}.${process.pid}.${randomUUID()}.tmp`;
  try {
    await writeFile(backup, originalText, { mode: 0o600 });
    await chmod(backup, 0o600);
    await writeFile(temporary, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
    await rename(temporary, path);
  } catch (error) {
    await rm(temporary, { force: true }).catch(() => undefined);
    throw new CliActionableError(
      `Could not upgrade the CLI config to named instances (${(error as NodeJS.ErrnoException).code ?? String(error)}). ${path} was left unchanged.`,
      "config_migration_failed",
      `Make ${dirname(path)} writable (the CLI writes config.v1.bak.json and config.json there), then run the command again.`
    );
  }
}

export async function clearConfig(): Promise<void> {
  await rm(configPath(), { force: true });
}

export function normalizeAccountName(account?: string): string {
  return account?.trim() || "default";
}

/** The instance an account belongs to ("default" and unbound accounts belong to the built-in instance). */
export function accountInstance(config: BlocksCliConfig, account: string): string {
  return account === "default" ? BUILT_IN_INSTANCE : config.accounts[account]?.instance ?? BUILT_IN_INSTANCE;
}

/** A stored instance by name; the built-in one is synthesised. */
export function findInstance(config: BlocksCliConfig, name: string): InstanceRecord | undefined {
  if (name === BUILT_IN_INSTANCE) return { ...builtInInstance(), lastAccount: config.builtInInstance?.lastAccount };
  return config.instances?.[name];
}

/** Every instance, the built-in one first. */
export function listInstances(config: BlocksCliConfig): InstanceRecord[] {
  return [findInstance(config, BUILT_IN_INSTANCE)!, ...Object.values(config.instances ?? {}).sort((a, b) => a.name.localeCompare(b.name))];
}

/**
 * Resolves the instance (--instance > BLOCKS_CLI_INSTANCE > blocks.json pin > the --account's instance >
 * activeInstance > selise-cloud), then the account on it (--account > the instance's last account > the active
 * account when it belongs to the instance > an interactive pick among its accounts). The profile returned carries
 * the instance's hosts, client and key (plus the BLOCKS_CLI_* field overrides), so callers that read
 * profile.apiUrl/oidcUrl/clientId/rootTenantId reach only that instance. Reads config.json and the nearest
 * blocks.json; never calls the network.
 */
export async function resolveAccountProfile(
  config: BlocksCliConfig,
  override?: string,
  options: { allowPrompt?: boolean } = {}
): Promise<{ instance: string; name: string; profile: AccountProfile; consoleUrl: string }> {
  const requested = override?.trim();
  const instance = await resolveInstance(config, requested);
  const onInstance = (account: string): boolean => Boolean(config.accounts[account]) && accountInstance(config, account) === instance.name;
  const record = instanceOverrides(instance.record);
  const result = (name: string): { instance: string; name: string; profile: AccountProfile; consoleUrl: string } => ({
    instance: instance.name,
    name,
    profile: { ...config.accounts[name], ...legacyFields(record), instance: instance.name, ...osOverride() },
    // The console host (os.seliseblocks.com on SELISE cloud). It is not profile.osUrl, which for the built-in
    // instance is the API gateway: the Function service (/api/fn) is routed only on the console host.
    consoleUrl: record.osBaseUrl
  });

  if (requested) {
    if (!config.accounts[requested]) {
      throw new CliActionableError(
        `Account '${requested}' is not configured in the current config store.`,
        "account_not_configured",
        `blocks login --account ${requested}${instance.name === BUILT_IN_INSTANCE ? "" : ` --instance ${instance.name}`}`
      );
    }
    if (!onInstance(requested)) {
      throw new CliActionableError(
        `Account '${requested}' belongs to instance '${accountInstance(config, requested)}', but this command resolved instance '${instance.name}' (${instance.via}). Nothing was sent.`,
        "account_instance_mismatch",
        `blocks login --account <new> --instance ${instance.name}`
      );
    }
    return result(requested);
  }

  const last = instance.record.lastAccount;
  if (last && onInstance(last)) return result(last);
  const active = config.activeAccount?.trim();
  if (active && onInstance(active)) return result(active);

  const names = Object.keys(config.accounts).filter(onInstance);
  const signIn = instance.name === BUILT_IN_INSTANCE ? "blocks login --account <name>" : `blocks login --instance ${instance.name}`;
  if (names.length === 0) {
    throw new CliActionableError(
      instance.name === BUILT_IN_INSTANCE
        ? "No accounts are configured in the current config store."
        : `No account is signed in to instance '${instance.name}'. Run 'blocks login' to sign in to ${instance.name}.`,
      "account_not_selected",
      `Run '${signIn}'.`
    );
  }
  if (options.allowPrompt === false || !isInteractive()) {
    throw new CliActionableError(
      instance.name === BUILT_IN_INSTANCE
        ? "No active account is configured in the current config store."
        : `No active account is selected for instance '${instance.name}'.`,
      "account_not_selected",
      `Pass --account <name> or run '${signIn}'.`
    );
  }

  const index = names.length === 1
    ? 0
    : await selectFromList(`Choose an account for instance ${instance.name}:`, names);
  const name = names[index];
  await writeConfig({ ...config, activeAccount: name });
  return result(name);
}

/** A new account profile bound to an instance; the legacy host fields are written from it for older CLIs. */
export function createAccountProfile(config?: BlocksCliConfig, instance: string = BUILT_IN_INSTANCE): AccountProfile {
  const record = (config && findInstance(config, instance)) ?? builtInInstance();
  const now = new Date().toISOString();
  return { ...legacyFields(record), createdAt: now, instance: record.name, updatedAt: now };
}

/** The pre-instance account fields an older CLI reads, written from the account's instance (downgrade-safe). */
export function legacyFields(record: InstanceRecord): Pick<AccountProfile, "apiUrl" | "clientId" | "oidcUrl" | "osUrl" | "rootTenantId" | "scope"> {
  return {
    apiUrl: record.apiBaseUrl,
    clientId: record.clientId,
    oidcUrl: record.iamBaseUrl,
    // The built-in instance's legacy osUrl is the API gateway (what older CLIs expect); others store the console host.
    osUrl: record.source === "built-in" ? DEFAULT_OS_URL : record.osBaseUrl,
    rootTenantId: record.apiKey,
    scope: record.scope ?? DEFAULT_SCOPE
  };
}

/**
 * Brings any config (a pre-instance file, or one written by an older CLI) to configVersion 2: "default" and
 * accounts on the compiled defaults belong to selise-cloud; every other account gets a 'migrated-<account>'
 * instance built from its stored values. Idempotent; tokens are keyed by account and never touched.
 */
function normalizeConfig(config: Partial<BlocksCliConfig>): BlocksCliConfig {
  const instances: Record<string, InstanceRecord> = {};
  for (const [name, record] of Object.entries(config.instances ?? {})) {
    if (name === BUILT_IN_INSTANCE || !record || typeof record !== "object") continue;
    instances[name] = { ...record, name, apiRouting: "gateway", serviceVersion: "v4" };
  }

  const builtIn = builtInInstance();
  const accounts: Record<string, AccountProfile> = {};
  for (const [name, profile] of Object.entries(config.accounts ?? {})) {
    const filled: AccountProfile = {
      ...profile,
      apiUrl: profile.apiUrl ?? DEFAULT_API_URL,
      clientId: profile.clientId ?? DEFAULT_OS_CLIENT_ID,
      createdAt: profile.createdAt ?? DEFAULT_PROFILE_TIMESTAMP,
      oidcUrl: profile.oidcUrl ?? DEFAULT_OIDC_URL,
      osUrl: !profile.osUrl || profile.osUrl === BAD_GATEWAY_OS_URL ? DEFAULT_OS_URL : profile.osUrl,
      rootTenantId: profile.rootTenantId ?? DEFAULT_ROOT_TENANT_ID,
      scope: profile.scope ?? DEFAULT_SCOPE,
      updatedAt: profile.updatedAt ?? DEFAULT_PROFILE_TIMESTAMP
    };
    const instance = name === "default" ? BUILT_IN_INSTANCE : bindInstance(name, filled, instances);
    const record = instance === BUILT_IN_INSTANCE ? builtIn : instances[instance];
    accounts[name] = name === "default"
      ? defaultProfile(profile)
      : { ...filled, ...legacyFields(record), instance };
  }

  if (Object.keys(accounts).length === 0) {
    const fallback = defaultConfig();
    if (config.selectedProject) fallback.accounts.default.selectedProject = config.selectedProject;
    return { ...fallback, instances, activeInstance: validInstance(config.activeInstance, instances) };
  }

  const migrating = typeof config.configVersion !== "number";
  const requestedActive = migrating ? config.activeAccount ?? "default" : config.activeAccount;
  const activeAccount = requestedActive && accounts[requestedActive] ? requestedActive : undefined;
  if (config.selectedProject && activeAccount && !accounts[activeAccount].selectedProject) {
    accounts[activeAccount] = { ...accounts[activeAccount], selectedProject: config.selectedProject };
  }

  // An instance remembers the last account used on it; it must still exist and belong to it.
  const bound = (instance: string, account?: string): string | undefined =>
    account && accounts[account] && accounts[account].instance === instance ? account : undefined;
  for (const record of Object.values(instances)) {
    const last = bound(record.name, record.lastAccount);
    if (last) record.lastAccount = last;
    else delete record.lastAccount;
  }
  let builtInLast = bound(BUILT_IN_INSTANCE, config.builtInInstance?.lastAccount);
  if (activeAccount) {
    const instance = accounts[activeAccount].instance!;
    if (instance === BUILT_IN_INSTANCE) builtInLast = activeAccount;
    else instances[instance].lastAccount = activeAccount;
  }

  return {
    configVersion: CONFIG_VERSION,
    activeInstance: migrating && activeAccount ? accounts[activeAccount].instance : validInstance(config.activeInstance, instances),
    activeAccount,
    accounts,
    instances,
    ...(builtInLast ? { builtInInstance: { lastAccount: builtInLast } } : {})
  };
}

/** The instance an existing account belongs to; creates its migrated instance when it has none yet. */
function bindInstance(account: string, profile: AccountProfile, instances: Record<string, InstanceRecord>): string {
  if (profile.instance === BUILT_IN_INSTANCE) return BUILT_IN_INSTANCE;
  if (profile.instance && instances[profile.instance]) return profile.instance;
  if (
    profile.apiUrl === DEFAULT_API_URL
    && profile.oidcUrl === DEFAULT_OIDC_URL
    && profile.clientId === DEFAULT_OS_CLIENT_ID
    && profile.rootTenantId === DEFAULT_ROOT_TENANT_ID
  ) {
    return BUILT_IN_INSTANCE;
  }

  const now = new Date().toISOString();
  const record: InstanceRecord = {
    name: "",
    serviceVersion: "v4",
    apiBaseUrl: profile.apiUrl,
    apiKey: profile.rootTenantId ?? DEFAULT_ROOT_TENANT_ID,
    iamBaseUrl: profile.oidcUrl,
    osBaseUrl: profile.osUrl,
    clientId: profile.clientId,
    scope: profile.scope,
    apiRouting: "gateway",
    source: "migrated",
    createdAt: now,
    updatedAt: now
  };
  // Keep a name an older CLI left on the account when it is still free (it dropped the instance list, not the binding).
  const preferred = profile.instance && /^[a-z0-9][a-z0-9-]{0,62}$/.test(profile.instance) ? profile.instance : undefined;
  const base = preferred ?? `migrated-${account.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "")}`.slice(0, 63).replace(/-+$/, "");
  let name = base;
  for (let suffix = 2; instances[name] || name === BUILT_IN_INSTANCE; suffix++) name = `${base.slice(0, 60)}-${suffix}`;
  instances[name] = { ...record, name };
  return name;
}

/** BLOCKS_CLI_OS_URL also overrides the legacy osUrl of a built-in profile (PR #61 behaviour). */
function osOverride(): { osUrl?: string } {
  const osUrl = nonEmptyEnv("BLOCKS_CLI_OS_URL");
  return osUrl ? { osUrl } : {};
}

function validInstance(name: string | undefined, instances: Record<string, InstanceRecord>): string {
  return name && instances[name] ? name : BUILT_IN_INSTANCE;
}

function defaultConfig(): BlocksCliConfig {
  return {
    configVersion: CONFIG_VERSION,
    activeInstance: BUILT_IN_INSTANCE,
    activeAccount: "default",
    accounts: {
      default: defaultProfile()
    },
    instances: {},
    builtInInstance: { lastAccount: "default" }
  };
}

function defaultProfile(existing?: Partial<AccountProfile>): AccountProfile {
  return {
    ...legacyFields(builtInInstance()),
    createdAt: existing?.createdAt ?? DEFAULT_PROFILE_TIMESTAMP,
    instance: BUILT_IN_INSTANCE,
    selectedProject: existing?.selectedProject,
    updatedAt: DEFAULT_PROFILE_TIMESTAMP
  };
}

function nonEmptyEnv(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value || undefined;
}
