import { booleanFlag, stringFlag } from "./args.js";
import {
  accountInstance,
  BUILT_IN_INSTANCE,
  builtInInstance,
  findInstance,
  isBuiltInHost,
  readConfig,
  writeConfig,
  type BlocksCliConfig,
  type InstanceRecord
} from "./config.js";
import { CliActionableError } from "./errors.js";
import { validateIamDiscovery, type DiscoveredInstance } from "./instance-discovery.js";
import { checkInstanceVersion, strictVersionFromEnv } from "./instance-version.js";
import { writeOutput } from "./output.js";
import { isInteractive, promptText } from "./prompt.js";
import { findWorkspace, type BlocksWorkspaceInstancePin } from "./workspace.js";

export const INSTANCE_NAME_PATTERN = /^[a-z0-9][a-z0-9-]{0,62}$/;

/** Where the resolved instance came from, for messages. */
export type InstanceSource = "--instance" | "BLOCKS_CLI_INSTANCE" | "blocks.json" | "--account" | "activeInstance" | "built-in";

export type ResolvedInstance = { name: string; record: InstanceRecord; via: InstanceSource };

let instanceFlag: string | undefined;

/** The global --instance flag for this process (set once by the entry point before the command runs). */
export function setInstanceOverride(name: string | undefined): void {
  instanceFlag = name?.trim() || undefined;
}

/** Runs `operation` with --instance forced to `name`, e.g. to log out the accounts of an instance being removed. */
export async function withInstanceOverride<T>(name: string, operation: () => Promise<T>): Promise<T> {
  const previous = instanceFlag;
  instanceFlag = name;
  try {
    return await operation();
  } finally {
    instanceFlag = previous;
  }
}

/**
 * The instance for this command: --instance > BLOCKS_CLI_INSTANCE > the nearest blocks.json pin > the --account's
 * instance > activeInstance > selise-cloud. Reads only config and blocks.json.
 */
export async function resolveInstance(config: BlocksCliConfig, accountOverride?: string): Promise<ResolvedInstance> {
  if (instanceFlag) return { ...requireInstance(config, instanceFlag), via: "--instance" };
  const fromEnv = process.env.BLOCKS_CLI_INSTANCE?.trim();
  if (fromEnv) return { ...requireInstance(config, fromEnv), via: "BLOCKS_CLI_INSTANCE" };

  const workspace = await findWorkspace();
  const pin = workspace?.config.instance;
  if (pin && typeof pin === "object") {
    const record = matchPin(config, pin, workspace!.path);
    return { name: record.name, record, via: "blocks.json" };
  }

  const account = accountOverride?.trim();
  if (account && config.accounts[account]) {
    return { ...requireInstance(config, accountInstance(config, account)), via: "--account" };
  }

  const active = config.activeInstance && findInstance(config, config.activeInstance);
  if (active) return { name: active.name, record: active, via: "activeInstance" };
  return { ...requireInstance(config, BUILT_IN_INSTANCE), via: "built-in" };
}

export function requireInstance(config: BlocksCliConfig, name: string): { name: string; record: InstanceRecord } {
  const record = findInstance(config, name);
  if (!record) {
    throw new CliActionableError(`Instance '${name}' is not configured.`, "instance_not_found", "blocks instance list");
  }
  return { name, record };
}

/**
 * A blocks.json pin names the instance by identity (API base URL + X-Blocks-Key): a local instance with that
 * identity wins whatever its local name. A local instance with the pinned name but another identity is an error,
 * never a fallback to the active instance.
 */
export function matchPin(config: BlocksCliConfig, pin: BlocksWorkspaceInstancePin, path: string): InstanceRecord {
  const osBaseUrl = typeof pin.osBaseUrl === "string" && pin.osBaseUrl ? pin.osBaseUrl : undefined;
  const addStep = osBaseUrl ? `blocks instance add ${osBaseUrl}` : "blocks instance add <console URL>";
  const name = typeof pin.name === "string" ? pin.name : undefined;
  const all = allInstances(config);

  if (typeof pin.apiBaseUrl === "string" && typeof pin.apiKey === "string") {
    const same = all.filter((record) => sameIdentity(record, pin.apiBaseUrl!, pin.apiKey!));
    if (same.length > 0) return same.find((record) => record.name === name) ?? same[0];
    const named = name ? all.find((record) => record.name === name) : undefined;
    if (named) {
      throw new CliActionableError(
        `${path} pins instance '${name}' (${pin.apiBaseUrl}), but the local instance '${name}' is ${named.apiBaseUrl} with another X-Blocks-Key or API URL.`,
        "instance_mismatch",
        addStep
      );
    }
  } else if (name) {
    const named = all.find((record) => record.name === name);
    if (named) return named;
  }

  throw new CliActionableError(
    `${path} pins instance '${name ?? pin.apiBaseUrl ?? "unknown"}', which is not configured in this CLI.`,
    "instance_not_configured",
    addStep
  );
}

/** The pin `blocks use` writes into blocks.json: identity and console host only, no secrets. */
export function instancePin(record: InstanceRecord): BlocksWorkspaceInstancePin {
  return { name: record.name, apiBaseUrl: record.apiBaseUrl, apiKey: record.apiKey, osBaseUrl: record.osBaseUrl };
}

export function allInstances(config: BlocksCliConfig): InstanceRecord[] {
  return [findInstance(config, BUILT_IN_INSTANCE)!, ...Object.values(config.instances ?? {})];
}

export function sameIdentity(record: Pick<InstanceRecord, "apiBaseUrl" | "apiKey">, apiBaseUrl: string, apiKey: string): boolean {
  return trimSlashes(record.apiBaseUrl).toLowerCase() === trimSlashes(apiBaseUrl).toLowerCase() && record.apiKey === apiKey;
}

/** The existing instance with this name or identity, if any. */
export function findDuplicate(config: BlocksCliConfig, record: Pick<InstanceRecord, "name" | "apiBaseUrl" | "apiKey">): InstanceRecord | undefined {
  return allInstances(config).find((existing) => existing.name === record.name || sameIdentity(existing, record.apiBaseUrl, record.apiKey));
}

/** CI field overrides, applied last and per field on top of the resolved instance. */
export function instanceOverrides(record: InstanceRecord): InstanceRecord {
  const env = (name: string): string | undefined => process.env[name]?.trim() || undefined;
  return {
    ...record,
    apiBaseUrl: env("BLOCKS_CLI_API_URL") ?? record.apiBaseUrl,
    iamBaseUrl: env("BLOCKS_CLI_OIDC_URL") ?? record.iamBaseUrl,
    osBaseUrl: env("BLOCKS_CLI_OS_URL") ?? record.osBaseUrl,
    apiKey: env("BLOCKS_CLI_ROOT_TENANT_ID") ?? record.apiKey,
    clientId: env("BLOCKS_CLI_CLIENT_ID") ?? record.clientId
  };
}

export function validateInstanceName(name: string): string {
  if (!INSTANCE_NAME_PATTERN.test(name) || name === BUILT_IN_INSTANCE) {
    throw new CliActionableError(
      name === BUILT_IN_INSTANCE
        ? `'${BUILT_IN_INSTANCE}' is the built-in instance's name and cannot be used.`
        : `Instance name '${name}' is invalid: use 1-63 lower-case letters, digits and '-', starting with a letter or digit.`,
      "instance_name_invalid"
    );
  }
  return name;
}

/** A name from free text (a discovery "name" or a host label): lower case, [a-z0-9-], at most 63 characters. */
export function slugifyInstanceName(text: string): string {
  const slug = text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 63).replace(/-+$/, "");
  return slug && slug !== BUILT_IN_INSTANCE ? slug : "instance";
}

/** `os.acme.com` → `acme`: the label before the top-level domain. */
export function defaultNameFromHost(hostname: string): string {
  const labels = hostname.toLowerCase().split(".").filter(Boolean);
  return slugifyInstanceName(labels.length >= 2 ? labels[labels.length - 2] : labels[0] ?? "instance");
}

/** Instance URLs are https; plain http only for localhost and 127.0.0.1 (local development). */
export function isAllowedInstanceUrl(url: URL): boolean {
  return url.protocol === "https:" || (url.protocol === "http:" && isLoopback(url.hostname));
}

export function isLoopback(hostname: string): boolean {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

/** Parses a user-given instance URL or bare host to its origin; refuses insecure URLs before any request. */
export function parseInstanceOrigin(input: string, field = "URL"): string {
  const text = input.trim();
  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    throw new CliActionableError(`${field} '${input}' is not a valid URL.`, "instance_url_insecure", "Pass an https:// URL, for example https://os.example.com.");
  }
  if (!isAllowedInstanceUrl(url)) {
    throw new CliActionableError(
      `${field} '${input}' is not https. Instances must use https (http only for localhost and 127.0.0.1).`,
      "instance_url_insecure",
      `Use https://${url.host || text}`
    );
  }
  return url.origin;
}

// Host rules ported from the browser extension (src/utils/v4-environment.ts): api./iam./os. and dev-/stg- prefixes.
const OS_HOST_PATTERN = /^(?:[a-z0-9]+-)?os\./i;

export function isOsHost(hostname: string): boolean {
  return OS_HOST_PATTERN.test(hostname);
}

function replaceServiceHostname(hostname: string, from: string, to: string): string | null {
  const prefixed = hostname.match(new RegExp(`^(dev|stg)-${from}\\.(.+)$`, "i"));
  if (prefixed) return `${prefixed[1]}-${to}.${prefixed[2]}`;
  if (hostname.toLowerCase().startsWith(`${from}.`)) return `${to}.${hostname.slice(from.length + 1)}`;
  const infix = `-${from}.`;
  const index = hostname.toLowerCase().indexOf(infix);
  if (index > 0) return `${hostname.slice(0, index)}-${to}.${hostname.slice(index + infix.length)}`;
  return null;
}

function deriveServiceOrigin(baseUrl: string, from: string, to: string): string | null {
  try {
    const url = new URL(trimSlashes(baseUrl));
    const hostname = replaceServiceHostname(url.hostname, from, to);
    if (!hostname) return null;
    url.hostname = hostname;
    return url.origin;
  } catch {
    return null;
  }
}

function ownOriginWhenOsHost(baseUrl: string): string | null {
  try {
    const url = new URL(trimSlashes(baseUrl));
    return isOsHost(url.hostname) ? url.origin : null;
  } catch {
    return null;
  }
}

function deriveFromOsHost(baseUrl: string, to: string): string | null {
  const origin = ownOriginWhenOsHost(baseUrl);
  return origin ? deriveServiceOrigin(origin, "os", to) : null;
}

export function deriveIamOrigin(baseUrl: string): string {
  return deriveServiceOrigin(baseUrl, "api", "iam") ?? deriveFromOsHost(baseUrl, "iam") ?? trimSlashes(baseUrl);
}

export function deriveApiOrigin(baseUrl: string): string {
  return deriveServiceOrigin(baseUrl, "iam", "api") ?? deriveFromOsHost(baseUrl, "api") ?? trimSlashes(baseUrl);
}

/** The os (console) origin for an instance URL, or null when no rule matches. */
export function deriveOsOrigin(baseUrl: string): string | null {
  return ownOriginWhenOsHost(baseUrl)
    ?? deriveServiceOrigin(baseUrl, "api", "os")
    ?? deriveServiceOrigin(baseUrl, "iam", "os")
    ?? deriveServiceOrigin(baseUrl, "localization", "os");
}

export function trimSlashes(value: string): string {
  return value.trim().replace(/\/+$/, "");
}

/** The extension's "Blocks OS Configuration JSON". */
export function extensionExport(record: InstanceRecord): { BLOCKS_PUBLIC_API_BASE_URL: string; BLOCKS_X_BLOCKS_KEY: string } {
  return { BLOCKS_PUBLIC_API_BASE_URL: record.apiBaseUrl, BLOCKS_X_BLOCKS_KEY: record.apiKey };
}

/** The CLI's own exchange format: instance definitions only, never tokens or accounts. */
export function cliExport(records: InstanceRecord[]): { blocksInstances: 1; instances: Array<Record<string, string | undefined>> } {
  return {
    blocksInstances: 1,
    instances: records.map((record) => ({
      name: record.name,
      displayName: record.displayName,
      serviceVersion: record.serviceVersion,
      apiBaseUrl: record.apiBaseUrl,
      apiKey: record.apiKey,
      iamBaseUrl: record.iamBaseUrl,
      osBaseUrl: record.osBaseUrl,
      clientId: record.clientId,
      platformVersion: record.platformVersion
    }))
  };
}

/**
 * Validates the extension's configuration JSON exactly as its instance setup dialog does
 * (object; non-empty strings; the URL starts with http:// or https://). Returns the two values.
 */
export function parseExtensionConfig(value: unknown): { apiBaseUrl: string; apiKey: string } {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw importInvalid("Configuration must be a JSON object");
  }
  const config = value as Record<string, unknown>;
  const apiBaseUrl = typeof config.BLOCKS_PUBLIC_API_BASE_URL === "string" ? config.BLOCKS_PUBLIC_API_BASE_URL.trim() : "";
  const apiKey = typeof config.BLOCKS_X_BLOCKS_KEY === "string" ? config.BLOCKS_X_BLOCKS_KEY.trim() : "";
  if (!apiBaseUrl) throw importInvalid("BLOCKS_PUBLIC_API_BASE_URL must be a non-empty string");
  if (!/^https?:\/\/.+/.test(apiBaseUrl)) throw importInvalid("BLOCKS_PUBLIC_API_BASE_URL must start with http:// or https://");
  if (!apiKey) throw importInvalid("BLOCKS_X_BLOCKS_KEY must be a non-empty string");
  return { apiBaseUrl: trimSlashes(apiBaseUrl), apiKey };
}

export function importInvalid(message: string): CliActionableError {
  return new CliActionableError(message, "instance_import_invalid", "Fix the JSON and run 'blocks instance import' again.");
}

/** Whether an account would end up on another instance than the one named. */
export function accountOnOtherInstance(config: BlocksCliConfig, account: string, instance: string): string | undefined {
  if (!config.accounts[account]) return undefined;
  const bound = accountInstance(config, account);
  return bound === instance ? undefined : bound;
}

// Shared by the 'blocks instance' commands.

type Flags = Record<string, string | boolean>;

/**
 * Turns discovery output into a record: version and routing checks, name, CLI client ID, duplicate check, then IAM
 * validation. Shared by `instance add`, `instance import` and `instance show --refresh`.
 */
export async function recordFromDiscovery(
  discovered: DiscoveredInstance,
  flags: Flags,
  label: string,
  mode: "add" | "import" | "refresh",
  existing?: InstanceRecord
): Promise<InstanceRecord> {
  checkInstanceVersion(discovered, label, { strict: strictFlag(flags) });

  const config = await readConfig();
  const name = existing?.name ?? validateInstanceName(stringFlag(flags, "name") || discovered.suggestedName);
  const clientId = await resolveClientId(stringFlag(flags, "client-id") || discovered.clientId || existing?.clientId, discovered.osBaseUrl);
  const now = new Date().toISOString();
  const record: InstanceRecord = {
    name,
    displayName: stringFlag(flags, "display-name") || discovered.displayName || existing?.displayName,
    serviceVersion: "v4",
    apiBaseUrl: discovered.apiBaseUrl,
    apiKey: discovered.apiKey,
    iamBaseUrl: discovered.iamBaseUrl,
    osBaseUrl: discovered.osBaseUrl,
    clientId,
    scope: existing?.scope,
    apiRouting: "gateway",
    platformVersion: discovered.platformVersion,
    source: mode === "import" ? "import" : discovered.source,
    discoveryUrl: discovered.discoveryUrl,
    discoveredAt: now,
    lastAccount: existing?.lastAccount,
    createdAt: existing?.createdAt ?? now,
    updatedAt: now
  };
  if (mode !== "refresh") requireUnique(config, record);
  progress(flags, `Checking IAM at ${record.iamBaseUrl}...`);
  await validateIamDiscovery(record.iamBaseUrl, record.apiKey);
  return record;
}

/** The CLI device-flow client: given, discovered, the compiled one on SELISE cloud hosts, else asked or refused. */
export async function resolveClientId(given: string | undefined, osBaseUrl: string): Promise<string> {
  if (given?.trim()) return given.trim();
  if (isBuiltInHost(new URL(osBaseUrl).hostname)) return builtInInstance().clientId;
  if (isInteractive()) {
    const typed = await promptText("CLI client ID (a device-flow client registered in this instance's IAM): ");
    if (typed) return typed;
  }
  throw new CliActionableError(
    "This instance does not publish a CLI client ID, and none was given.",
    "instance_client_id_required",
    "Re-run with --client-id <id> (ask the instance's operator for its CLI device-flow client)."
  );
}

export function requireUnique(config: BlocksCliConfig, record: Pick<InstanceRecord, "name" | "apiBaseUrl" | "apiKey">): void {
  const duplicate = findDuplicate(config, record);
  if (!duplicate) return;
  throw new CliActionableError(
    duplicate.name === record.name
      ? `An instance named '${duplicate.name}' already exists.`
      : `Instance '${duplicate.name}' already has API ${duplicate.apiBaseUrl} with this X-Blocks-Key.`,
    "instance_exists",
    `blocks instance show --refresh ${duplicate.name}`
  );
}

/** Shows the values, asks to confirm (--yes skips it; required without a TTY), then saves the record. */
export async function confirmAndSave(record: InstanceRecord, flags: Flags, question: string, options: { replace?: boolean } = {}): Promise<void> {
  for (const line of describeInstance(record)) progress(flags, `  ${line}`);
  await confirmInstanceChange(flags, question);

  const latest = await readConfig();
  if (!options.replace) requireUnique(latest, record);
  const use = booleanFlag(flags, "use");
  await writeConfig({
    ...latest,
    instances: { ...latest.instances, [record.name]: record },
    ...(use ? { activeInstance: record.name, activeAccount: record.lastAccount } : {})
  });

  if (flags.json) {
    writeOutput({ [options.replace ? "updated" : "added"]: true, active: use, instance: record }, flags);
    return;
  }
  const details = [record.displayName, record.serviceVersion, record.platformVersion ? `platform ${record.platformVersion}` : undefined].filter(Boolean).join(", ");
  console.log(`${options.replace ? "Updated" : "Added"} instance '${record.name}' (${details}). API ${record.apiBaseUrl}, X-Blocks-Key ${record.apiKey.slice(0, 4)}…`);
  if (use) console.log(`Instance '${record.name}' is now active. Run 'blocks login' to sign in to ${record.name}.`);
}

export async function confirmInstanceChange(flags: Flags, question: string): Promise<void> {
  if (booleanFlag(flags, "yes")) return;
  if (!isInteractive()) {
    throw new CliActionableError(
      `${question} Confirmation is required, and this command is running without a TTY.`,
      "confirmation_required",
      "Check the values above, then re-run with --yes."
    );
  }
  const answer = (await promptText(`${question} Type 'yes' to continue: `)).toLowerCase();
  if (answer !== "yes") throw new Error("Cancelled.");
}

export function describeInstance(record: InstanceRecord): string[] {
  return [
    `Name: ${record.name}${record.displayName ? ` (${record.displayName})` : ""}`,
    `Service version: ${record.serviceVersion}${record.platformVersion ? `, platform ${record.platformVersion}` : ""}`,
    `API base URL: ${record.apiBaseUrl}`,
    `X-Blocks-Key: ${record.apiKey}`,
    `IAM URL: ${record.iamBaseUrl}`,
    `OS URL: ${record.osBaseUrl}`,
    `CLI client ID: ${record.clientId}`,
    `Source: ${record.source}${record.discoveryUrl ? ` (${record.discoveryUrl})` : ""}`
  ];
}

/** Progress text: stdout normally, stderr under --json so stdout stays one JSON document. */
export function progress(flags: Flags, message: string): void {
  if (flags.json) console.error(message);
  else console.log(message);
}

export function strictFlag(flags: Flags): boolean {
  return booleanFlag(flags, "strict-version") || strictVersionFromEnv();
}

/** Public fields only: no tokens and no accounts. */
export function summary(record: InstanceRecord) {
  return {
    name: record.name,
    displayName: record.displayName ?? null,
    apiBaseUrl: record.apiBaseUrl,
    apiKey: record.apiKey,
    iamBaseUrl: record.iamBaseUrl,
    osBaseUrl: record.osBaseUrl,
    clientId: record.clientId,
    serviceVersion: record.serviceVersion,
    platformVersion: record.platformVersion ?? null,
    apiRouting: record.apiRouting,
    source: record.source,
    discoveryUrl: record.discoveryUrl ?? null,
    discoveredAt: record.discoveredAt ?? null,
    lastAccount: record.lastAccount ?? null
  };
}

