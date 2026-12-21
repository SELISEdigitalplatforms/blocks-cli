import { parseFlags, stringFlag } from "../lib/args.js";
import { logoutCurrentSession } from "../lib/auth.js";
import { accountInstance, readConfig } from "../lib/config.js";
import { writeOutput } from "../lib/output.js";
import { optionalSelectedProject } from "../lib/workspace.js";

export async function logout(argv: string[] = []): Promise<void> {
  const { flags } = parseFlags(argv);
  const accountOverride = stringFlag(flags, "account") || undefined;
  const tenantId = await optionalSelectedProject(flags);
  const result = await logoutCurrentSession(accountOverride, tenantId);
  if (result.warning) console.warn(`Warning: ${result.warning}`);
  const instance = accountInstance(await readConfig(), result.account);

  if (flags.json) {
    writeOutput({ account: result.account, hadTokens: result.hadTokens, loggedOut: true, warning: result.warning ?? null }, flags);
    return;
  }

  if (result.hadTokens) {
    console.log(`Logged out${accountOverride ? ` account '${accountOverride}'` : ""} (instance ${instance}).`);
    return;
  }

  console.log("No active login tokens found.");
}
