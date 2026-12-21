import { parseFlags } from "../../lib/args.js";
import { listInstances, readConfig } from "../../lib/config.js";
import { allInstances, sameIdentity, summary } from "../../lib/instances.js";
import { writeOutput } from "../../lib/output.js";
import { findWorkspace } from "../../lib/workspace.js";

/** blocks instance list [--json]: every instance, the active one marked '*', the one this folder pins '(project)'. */
export async function instanceList(argv: string[] = []): Promise<void> {
  const { flags } = parseFlags(argv);
  const config = await readConfig();
  const pinned = await pinnedInstanceName();
  const active = config.activeInstance;
  const rows = listInstances(config).map((record) => ({ ...summary(record), active: record.name === active, project: record.name === pinned }));

  if (flags.json) {
    writeOutput({ activeInstance: active, projectInstance: pinned ?? null, instances: rows }, flags);
    return;
  }
  for (const row of rows) {
    const marks = `${row.active ? "*" : " "} ${row.name}${row.project ? " (project)" : ""}`;
    const version = `${row.serviceVersion}${row.platformVersion ? `/${row.platformVersion}` : ""}`;
    console.log(`${marks}  ${row.displayName ?? "-"}  ${row.apiBaseUrl}  ${row.apiKey}  ${version}  ${row.source}`);
  }
}

/** The local instance the nearest blocks.json pins, by identity; undefined when there is no pin or no match. */
async function pinnedInstanceName(): Promise<string | undefined> {
  const pin = (await findWorkspace())?.config.instance;
  if (!pin || typeof pin.apiBaseUrl !== "string" || typeof pin.apiKey !== "string") return undefined;
  const config = await readConfig();
  const matches = allInstances(config).filter((record) => sameIdentity(record, pin.apiBaseUrl!, pin.apiKey!));
  return (matches.find((record) => record.name === pin.name) ?? matches[0])?.name;
}
