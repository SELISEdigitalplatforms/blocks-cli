import { parseFlags } from "../../lib/args.js";
import { logoutCurrentSession } from "../../lib/auth.js";
import { accountInstance, BUILT_IN_INSTANCE, readConfig, writeConfig } from "../../lib/config.js";
import { CliActionableError } from "../../lib/errors.js";
import { confirmInstanceChange, progress, requireInstance, withInstanceOverride } from "../../lib/instances.js";
import { writeOutput } from "../../lib/output.js";
import { removeAccountSecrets } from "../../lib/secret-store.js";
import { removeAccountTokens } from "../../lib/token-store.js";

/**
 * blocks instance remove <name> [--yes]: logs out (best effort) and deletes every account bound to the instance,
 * then the instance itself; the built-in instance becomes active if this one was.
 */
export async function instanceRemove(argv: string[]): Promise<void> {
  const { args, flags } = parseFlags(argv);
  if (!args[0]) throw new CliActionableError("Missing the instance name.", "missing_argument", "blocks instance list");
  if (args[0] === BUILT_IN_INSTANCE) {
    throw new CliActionableError(`'${BUILT_IN_INSTANCE}' is built in and cannot be removed.`, "instance_builtin_readonly");
  }
  const config = await readConfig();
  const { name } = requireInstance(config, args[0]);
  const accounts = Object.keys(config.accounts).filter((account) => accountInstance(config, account) === name);

  progress(flags, accounts.length > 0
    ? `Instance '${name}' has these accounts, which will be logged out and deleted: ${accounts.join(", ")}.`
    : `Instance '${name}' has no accounts.`);
  await confirmInstanceChange(flags, `Remove instance '${name}'?`);

  const warnings: string[] = [];
  for (const account of accounts) {
    try {
      // Pinned to this instance, so its tokens only ever go to this instance's hosts.
      const result = await withInstanceOverride(name, () => logoutCurrentSession(account));
      if (result.warning) warnings.push(`${account}: ${result.warning}`);
    } catch (error) {
      warnings.push(`${account}: ${error instanceof Error ? error.message : String(error)}`);
    }
    await removeAccountTokens(account);
    await removeAccountSecrets(account);
  }

  const latest = await readConfig();
  const { [name]: _removed, ...instances } = latest.instances ?? {};
  const remaining = Object.fromEntries(Object.entries(latest.accounts).filter(([account]) => !accounts.includes(account)));
  const wasActive = latest.activeInstance === name;
  await writeConfig({
    ...latest,
    accounts: remaining,
    instances,
    activeInstance: wasActive ? BUILT_IN_INSTANCE : latest.activeInstance,
    activeAccount: latest.activeAccount && remaining[latest.activeAccount] ? latest.activeAccount : wasActive ? latest.builtInInstance?.lastAccount : undefined
  });
  const after = await readConfig();

  for (const warning of warnings) console.error(`Warning: logout ${warning}`);
  if (flags.json) {
    writeOutput({ removed: name, accountsRemoved: accounts, activeInstance: after.activeInstance ?? BUILT_IN_INSTANCE }, flags);
    return;
  }
  console.log(`Removed instance '${name}'${accounts.length > 0 ? ` and its accounts ${accounts.join(", ")}` : ""}.`);
  if (wasActive) console.log(`Active instance: ${BUILT_IN_INSTANCE}.`);
}
