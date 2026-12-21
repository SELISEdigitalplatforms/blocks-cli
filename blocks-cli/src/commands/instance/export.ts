import { parseFlags, stringFlag } from "../../lib/args.js";
import { listInstances, readConfig } from "../../lib/config.js";
import { CliActionableError } from "../../lib/errors.js";
import { cliExport, extensionExport, requireInstance, resolveInstance } from "../../lib/instances.js";

/**
 * blocks instance export [<name>] [--format extension|cli] [--json]: instance definitions only, never tokens or
 * accounts. `extension` (default) is the browser extension's "Blocks OS Configuration JSON".
 */
export async function instanceExport(argv: string[] = []): Promise<void> {
  const { args, flags } = parseFlags(argv);
  const format = stringFlag(flags, "format") || "extension";
  if (format !== "extension" && format !== "cli") {
    throw new CliActionableError(`Unknown export format '${format}'.`, "invalid_argument", "Use --format extension or --format cli.");
  }
  const config = await readConfig();

  if (format === "cli") {
    const records = args[0] ? [requireInstance(config, args[0]).record] : listInstances(config);
    console.log(JSON.stringify(cliExport(records), null, 2));
    return;
  }
  const record = args[0] ? requireInstance(config, args[0]).record : (await resolveInstance(config)).record;
  console.log(JSON.stringify(extensionExport(record), null, flags.json ? 2 : undefined));
}
