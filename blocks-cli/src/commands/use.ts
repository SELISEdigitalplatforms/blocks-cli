import { stringFlag } from "../lib/args.js";
import { getImpersonatedProjectSession, stopProjectImpersonation, type ProjectSession } from "../lib/auth.js";
import { withAuthTransitionLock } from "../lib/auth-lock.js";
import { readConfig, resolveAccountProfile } from "../lib/config.js";
import { CliActionableError } from "../lib/errors.js";
import { writeOutput } from "../lib/output.js";
import { clearSelectedProject, optionalSelectedProject, parseCommand, saveSelectedProject } from "../lib/workspace.js";

export async function useProject(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const tenantId = args[0];
  if (!tenantId) throw new Error("Missing project tenant id.");

  const accountOverride = stringFlag(flags, "account") || undefined;
  const config = await readConfig();
  const { instance, name: accountName } = await resolveAccountProfile(config, accountOverride);

  // One lock for the whole switch (the session helpers re-enter it), so no other
  // command reads the token store between the stop, the start and a restore.
  const project = await withAuthTransitionLock(async () => {
    const previousTenantId = await optionalSelectedProject({ ...flags, account: accountName, project: false });
    const session = previousTenantId && previousTenantId !== tenantId
      ? await switchProject(accountName, previousTenantId, tenantId)
      : await getImpersonatedProjectSession(accountName, tenantId);
    await saveSelectedProject(tenantId, accountName);
    return session;
  });

  if (flags.json) {
    writeOutput({ account: accountName, impersonated: true, tenantId: project.tenantId }, flags);
  } else {
    console.log(`Selected project tenant ${tenantId} (instance ${instance})`);
    console.log(`Project session ready for tenant ${project.tenantId}.`);
  }
}

/**
 * Stops the previous project's impersonation and starts the new one. Switching
 * needs a fresh account refresh token to start the new impersonation -- the one
 * used to start the old impersonation was already consumed by the server, so the
 * old session must be stopped first to get a new one back.
 *
 * Once stopped, the token store holds only account-mode tokens for the root
 * tenant. If the new impersonation then fails (unknown, root or unshared
 * tenant), leaving it that way would run the next project-scoped command
 * against the root tenant. So, like withAccountMode, start the previous
 * project's impersonation again; if even that fails, clear the selection so
 * project-scoped commands stop with project_not_selected instead.
 */
async function switchProject(accountName: string, previousTenantId: string, tenantId: string): Promise<ProjectSession> {
  await stopProjectImpersonation(accountName, previousTenantId);
  try {
    return await getImpersonatedProjectSession(accountName, tenantId);
  } catch (switchError) {
    try {
      await getImpersonatedProjectSession(accountName, previousTenantId);
    } catch (restoreError) {
      await clearSelectedProject(accountName);
      throw new CliActionableError(
        `Could not select project ${tenantId}, and project ${previousTenantId} could not be restored: ${errorMessage(restoreError)}.`,
        "project_not_selected",
        "blocks use <tenantId>"
      );
    }
    throw new CliActionableError(
      `Could not select project ${tenantId}: ${errorMessage(switchError)}. Still using project ${previousTenantId}.`,
      "project_switch_failed",
      `blocks use ${tenantId} after fixing the cause`
    );
  }
}

function errorMessage(error: unknown): string {
  // The reason is embedded mid-sentence, so drop its own closing full stop.
  const message = error instanceof Error ? error.message : String(error);
  return message.endsWith(".") ? message.slice(0, -1) : message;
}
