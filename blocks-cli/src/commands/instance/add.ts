import { booleanFlag, parseFlags, stringFlag } from "../../lib/args.js";
import { readConfig, type InstanceRecord } from "../../lib/config.js";
import { CliActionableError } from "../../lib/errors.js";
import { discoverInstance, validateIamDiscovery } from "../../lib/instance-discovery.js";
import { checkInstanceVersion } from "../../lib/instance-version.js";
import {
  confirmAndSave,
  deriveIamOrigin,
  deriveOsOrigin,
  parseInstanceOrigin,
  progress,
  recordFromDiscovery,
  requireUnique,
  resolveClientId,
  strictFlag,
  validateInstanceName
} from "../../lib/instances.js";
import { isInteractive, promptText } from "../../lib/prompt.js";

type Flags = Record<string, string | boolean>;

/**
 * blocks instance add <url> [--name <n>] [--display-name <t>] [--client-id <id>] [--use] [--yes]
 * blocks instance add <name> --manual --api-url <url> --x-blocks-key <id> [--iam-url <url>] [--os-url <url>] --client-id <id>
 */
export async function instanceAdd(argv: string[]): Promise<void> {
  const { args, flags } = parseFlags(argv);
  const record = booleanFlag(flags, "manual")
    ? await manualRecord(args[0], flags)
    : await discoveredRecord(args[0], flags);
  await confirmAndSave(record, flags, "Add this instance?");
}

async function discoveredRecord(target: string | undefined, flags: Flags): Promise<InstanceRecord> {
  if (!target) {
    throw new CliActionableError("Missing the instance URL.", "missing_argument", "blocks instance add <console URL> (or blocks instance add <name> --manual ...)");
  }
  const origin = parseInstanceOrigin(target);
  progress(flags, `Discovering the Blocks instance at ${origin}...`);
  const discovered = await discoverInstance(origin);
  return await recordFromDiscovery(discovered, flags, `at ${origin}`, "add");
}

async function manualRecord(target: string | undefined, flags: Flags): Promise<InstanceRecord> {
  const ask = async (given: string, label: string): Promise<string> => {
    const value = given.trim();
    if (value) return value;
    if (isInteractive() && !flags.json) return await promptText(`${label}: `);
    return "";
  };

  const name = validateInstanceName((target ?? "").trim() || await ask(stringFlag(flags, "name"), "Instance name"));
  const serviceVersion = (stringFlag(flags, "service-version") || (isInteractive() && !flags.json ? await promptText("Microservice version [v4]: ") : "") || "v4").trim();
  checkInstanceVersion({ serviceVersion, apiRouting: "gateway" }, `'${name}'`, { strict: strictFlag(flags) });

  const apiText = await ask(stringFlag(flags, "api-url"), "API base URL");
  const apiKey = await ask(stringFlag(flags, "x-blocks-key"), "X-Blocks-Key");
  const clientText = await ask(stringFlag(flags, "client-id"), "CLI client ID");
  const missing = [["--api-url", apiText], ["--x-blocks-key", apiKey]].filter(([, value]) => !value).map(([flag]) => flag);
  if (missing.length > 0) {
    throw new CliActionableError(
      `Manual instance setup needs ${missing.join(" and ")}.`,
      "missing_argument",
      `blocks instance add ${name} --manual --api-url <url> --x-blocks-key <id> --client-id <id>`
    );
  }

  const apiBaseUrl = parseInstanceOrigin(apiText, "API base URL");
  const iamBaseUrl = parseInstanceOrigin(stringFlag(flags, "iam-url") || deriveIamOrigin(apiBaseUrl), "IAM URL");
  const osBaseUrl = parseInstanceOrigin(stringFlag(flags, "os-url") || deriveOsOrigin(apiBaseUrl) || apiBaseUrl, "OS URL");
  const clientId = await resolveClientId(clientText || undefined, osBaseUrl);
  const now = new Date().toISOString();
  const record: InstanceRecord = {
    name,
    displayName: stringFlag(flags, "display-name") || undefined,
    serviceVersion: "v4",
    apiBaseUrl,
    apiKey,
    iamBaseUrl,
    osBaseUrl,
    clientId,
    apiRouting: "gateway",
    source: "manual",
    createdAt: now,
    updatedAt: now
  };
  requireUnique(await readConfig(), record);
  progress(flags, `Checking IAM at ${iamBaseUrl}...`);
  await validateIamDiscovery(iamBaseUrl, apiKey);
  return record;
}

