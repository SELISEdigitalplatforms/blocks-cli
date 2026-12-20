import { booleanFlag, parseFlags } from "../../lib/args.js";
import { BUILT_IN_INSTANCE, readConfig, writeConfig } from "../../lib/config.js";
import { CliActionableError } from "../../lib/errors.js";
import { discoverInstance } from "../../lib/instance-discovery.js";
import { describeInstance, progress, recordFromDiscovery, requireInstance, resolveInstance, summary } from "../../lib/instances.js";
import { writeOutput } from "../../lib/output.js";

/** blocks instance show [<name>] [--refresh] [--json]: one record; --refresh re-runs discovery (never renames). */
export async function instanceShow(argv: string[] = []): Promise<void> {
  const { args, flags } = parseFlags(argv);
  const config = await readConfig();
  let record = args[0] ? requireInstance(config, args[0]).record : (await resolveInstance(config)).record;

  if (booleanFlag(flags, "refresh")) {
    if (record.name === BUILT_IN_INSTANCE) {
      throw new CliActionableError(`'${BUILT_IN_INSTANCE}' is built in; its values come with the CLI and cannot be refreshed.`, "instance_builtin_readonly");
    }
    const origin = record.osBaseUrl;
    progress(flags, `Re-running discovery at ${origin}...`);
    const discovered = await discoverInstance(origin);
    record = await recordFromDiscovery(discovered, flags, `'${record.name}'`, "refresh", record);
    const latest = await readConfig();
    await writeConfig({ ...latest, instances: { ...latest.instances, [record.name]: record } });
  }

  if (flags.json) {
    writeOutput({ instance: summary(record), active: record.name === config.activeInstance }, flags);
    return;
  }
  for (const line of describeInstance(record)) console.log(line);
  if (record.lastAccount) console.log(`Last account: ${record.lastAccount}`);
}
