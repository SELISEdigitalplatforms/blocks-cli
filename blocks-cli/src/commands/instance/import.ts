import { readFile } from "node:fs/promises";
import { parseFlags, stringFlag } from "../../lib/args.js";
import { readConfig, type InstanceRecord } from "../../lib/config.js";
import { CliActionableError } from "../../lib/errors.js";
import { discoverInstance, validateIamDiscovery, type DiscoveredInstance } from "../../lib/instance-discovery.js";
import { checkInstanceVersion } from "../../lib/instance-version.js";
import {
  confirmAndSave,
  deriveIamOrigin,
  deriveOsOrigin,
  importInvalid,
  parseExtensionConfig,
  parseInstanceOrigin,
  progress,
  requireUnique,
  resolveClientId,
  strictFlag,
  validateInstanceName
} from "../../lib/instances.js";
import { isInteractive, promptText } from "../../lib/prompt.js";

type Flags = Record<string, string | boolean>;

/**
 * blocks instance import <file|-> [--name <n>] [--client-id <id>] [--yes]: the extension's configuration JSON
 * ({ BLOCKS_PUBLIC_API_BASE_URL, BLOCKS_X_BLOCKS_KEY }) or the CLI's own export ({ blocksInstances: 1, instances }).
 */
export async function instanceImport(argv: string[]): Promise<void> {
  const { args, flags } = parseFlags(argv);
  const source = args[0];
  if (!source) throw new CliActionableError("Missing the file to import ('-' reads standard input).", "missing_argument", "blocks instance import <file|->");

  const text = source === "-" ? await readStdin() : await readFile(source, "utf8");
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw importInvalid("Enter valid JSON");
  }

  if (typeof value === "object" && value !== null && !Array.isArray(value) && "blocksInstances" in value) {
    for (const record of cliRecords(value as Record<string, unknown>, flags)) {
      checkInstanceVersion(record, `'${record.name}'`, { strict: strictFlag(flags) });
      requireUnique(await readConfig(), record);
      progress(flags, `Checking IAM at ${record.iamBaseUrl}...`);
      await validateIamDiscovery(record.iamBaseUrl, record.apiKey);
      await confirmAndSave(record, flags, `Import instance '${record.name}'?`);
    }
    return;
  }

  await confirmAndSave(await fromExtensionConfig(value, flags), flags, "Import this instance?");
}

/** Extension JSON: validated like the extension, hosts derived, discovery tried on the derived os origin. */
async function fromExtensionConfig(value: unknown, flags: Flags): Promise<InstanceRecord> {
  const { apiBaseUrl: apiText, apiKey } = parseExtensionConfig(value);
  const apiBaseUrl = parseInstanceOrigin(apiText, "BLOCKS_PUBLIC_API_BASE_URL");
  const osOrigin = deriveOsOrigin(apiBaseUrl);
  let name = stringFlag(flags, "name").trim();
  if (!name && isInteractive() && !flags.json) name = await promptText("Instance name: ");
  if (!name) {
    throw new CliActionableError("Importing the extension's configuration needs a name for the instance.", "missing_argument", "Re-run with --name <name>.");
  }
  validateInstanceName(name);

  requireUnique(await readConfig(), { name, apiBaseUrl, apiKey });


  let discovered: DiscoveredInstance | undefined;
  if (osOrigin) {
    progress(flags, `Looking up the rest of the instance at ${osOrigin}...`);
    try {
      discovered = await discoverInstance(osOrigin);
    } catch (error) {
      if (!(error instanceof CliActionableError) || error.code !== "instance_discovery_failed") throw error;
      progress(flags, `Discovery found nothing (${error.message}); using the derived hosts.`);
    }
  }
  if (discovered) checkInstanceVersion(discovered, `at ${osOrigin}`, { strict: strictFlag(flags) });

  const osBaseUrl = discovered?.osBaseUrl ?? osOrigin ?? apiBaseUrl;
  const iamBaseUrl = discovered?.iamBaseUrl ?? deriveIamOrigin(apiBaseUrl);
  const clientId = await resolveClientId(stringFlag(flags, "client-id") || discovered?.clientId, osBaseUrl);
  const now = new Date().toISOString();
  const record: InstanceRecord = {
    name,
    displayName: stringFlag(flags, "display-name") || discovered?.displayName,
    serviceVersion: "v4",
    apiBaseUrl,
    apiKey,
    iamBaseUrl,
    osBaseUrl,
    clientId,
    apiRouting: "gateway",
    platformVersion: discovered?.platformVersion,
    source: "import",
    discoveryUrl: discovered?.discoveryUrl,
    discoveredAt: discovered ? now : undefined,
    createdAt: now,
    updatedAt: now
  };
  requireUnique(await readConfig(), record);
  progress(flags, `Checking IAM at ${iamBaseUrl}...`);
  await validateIamDiscovery(iamBaseUrl, apiKey);
  return record;
}

/** The CLI export format; every field is checked before anything is saved. */
function cliRecords(document: Record<string, unknown>, flags: Flags): InstanceRecord[] {
  if (document.blocksInstances !== 1 || !Array.isArray(document.instances) || document.instances.length === 0) {
    throw importInvalid("blocksInstances must be 1 and instances a non-empty list");
  }
  const rename = stringFlag(flags, "name").trim();
  if (rename && document.instances.length > 1) throw importInvalid("--name can only rename a single imported instance");

  const now = new Date().toISOString();
  return document.instances.map((entry, index) => {
    if (typeof entry !== "object" || entry === null) throw importInvalid(`instances[${index}] must be an object`);
    const item = entry as Record<string, unknown>;
    const text = (key: string): string => {
      const value = item[key];
      if (typeof value !== "string" || !value.trim()) throw importInvalid(`instances[${index}].${key} must be a non-empty string`);
      return value.trim();
    };
    const optional = (key: string): string | undefined => typeof item[key] === "string" && (item[key] as string).trim() ? (item[key] as string).trim() : undefined;
    return {
      name: validateInstanceName(rename || text("name")),
      displayName: optional("displayName"),
      serviceVersion: text("serviceVersion") as "v4",
      apiBaseUrl: parseInstanceOrigin(text("apiBaseUrl"), `instances[${index}].apiBaseUrl`),
      apiKey: text("apiKey"),
      iamBaseUrl: parseInstanceOrigin(text("iamBaseUrl"), `instances[${index}].iamBaseUrl`),
      osBaseUrl: parseInstanceOrigin(text("osBaseUrl"), `instances[${index}].osBaseUrl`),
      clientId: text("clientId"),
      apiRouting: "gateway",
      platformVersion: optional("platformVersion"),
      source: "import",
      createdAt: now,
      updatedAt: now
    };
  });
}

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks).toString("utf8");
}
