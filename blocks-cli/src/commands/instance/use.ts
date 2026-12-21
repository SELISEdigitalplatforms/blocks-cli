import { booleanFlag, parseFlags } from "../../lib/args.js";
import { readConfig, writeConfig } from "../../lib/config.js";
import { CliActionableError } from "../../lib/errors.js";
import { requireInstance } from "../../lib/instances.js";
import { writeOutput } from "../../lib/output.js";
import { saveInstancePin } from "../../lib/workspace.js";

/**
 * blocks instance use <name> [--pin]: makes the instance active and selects its last-used account (or none).
 * blocks.json is left alone unless --pin is given.
 */
export async function instanceUse(argv: string[]): Promise<void> {
  const { args, flags } = parseFlags(argv);
  if (!args[0]) throw new CliActionableError("Missing the instance name.", "missing_argument", "blocks instance list");
  const config = await readConfig();
  const { name, record } = requireInstance(config, args[0]);
  const account = record.lastAccount && config.accounts[record.lastAccount] ? record.lastAccount : undefined;
  await writeConfig({ ...config, activeInstance: name, activeAccount: account });
  const pinnedIn = booleanFlag(flags, "pin") ? await saveInstancePin(record) : undefined;

  if (flags.json) {
    writeOutput({ activeInstance: name, activeAccount: account ?? null, pinned: pinnedIn ?? null }, flags);
    return;
  }
  console.log(`Active instance: ${name}.`);
  if (account) console.log(`Active account: ${account}.`);
  else console.log(`Run 'blocks login' to sign in to ${name}.`);
  if (pinnedIn) console.log(`Pinned ${name} in ${pinnedIn}.`);
}
