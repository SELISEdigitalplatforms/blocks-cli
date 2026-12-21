import { booleanFlag, stringFlag } from "../../../lib/args.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { CliActionableError } from "../../../lib/errors.js";
import {
  boundedInteger,
  cancelDeploy,
  commitWorkspace,
  type DeployRecord,
  deployFailure,
  deploySummary,
  type FnContext,
  getDeploy,
  getWorkingCopy,
  intervalMs,
  listDeploys,
  recordLive,
  requireArg,
  requireCommitted,
  startDeploy,
  startRollback,
  waitForDeploy
} from "../../../lib/function-app.js";
import { writeOutput } from "../../../lib/output.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

const DEFAULT_TIMEOUT_SECONDS = 900;

async function context(flags: Record<string, string | boolean>): Promise<FnContext> {
  return { projectKey: await selectedProject(flags), flags };
}

/**
 * The deploy is good and live, so a failed record in Blocks OS must not fail the command: warn on stderr (exit 0) and
 * say how to record it later (`deploys wait` records an ended deploy and is safe to repeat).
 */
async function recordLiveOrWarn(ctx: FnContext, record: DeployRecord): Promise<{ recorded: boolean; commitId?: string; reason?: string }> {
  try {
    return await recordLive(ctx, record);
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    const hint = `Record it with: blocks logic function deploys wait ${record.deployId}`;
    console.error(`Warning: deploy ${record.deployId} succeeded, but Blocks OS was not told the new live version (${why}). ${hint}`);
    return { recorded: false, reason: `Not recorded in Blocks OS (${why}). ${hint}` };
  }
}

/** Waits for the deploy, records a success in Blocks OS, and prints the result; a failure exits non-zero. */
async function finish(ctx: FnContext, deployId: string, flags: Record<string, string | boolean>): Promise<void> {
  const timeout = boundedInteger(flags, "timeout", DEFAULT_TIMEOUT_SECONDS, 10, 7200);
  const record: DeployRecord = await waitForDeploy(ctx, deployId, timeout, intervalMs(flags));
  if (record.status !== "succeeded") throw deployFailure(record);
  const live = await recordLiveOrWarn(ctx, record);
  writeOutput(deploySummary(record, { recordedInOs: live.recorded, liveCommitId: live.commitId, ...(live.reason ? { note: live.reason } : {}) }), flags);
}

/**
 * Deploys the project's functions: commits the draft first when it has changes (or deploys --commit), starts the
 * build, waits for it, then records the new live commit in Blocks OS. One deploy runs per project.
 */
export async function logicFunctionDeploy(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const message = stringFlag(flags, "message") || undefined;
  if (message && message.length > 500) throw new CliActionableError("--message is at most 500 characters.", "FN_BAD_REQUEST");
  const noWait = booleanFlag(flags, "no-wait");
  const ctx = await context(flags);

  let commitId = stringFlag(flags, "commit") || undefined;
  let commitFirst = false;
  let draftVersion = 0;
  if (!commitId) {
    const copy = await getWorkingCopy(ctx);
    draftVersion = copy.version;
    if (copy.conflicts.length > 0) {
      throw new CliActionableError(`The draft has open conflicts: ${copy.conflicts.join(", ")}.`, "FN_MERGE_CONFLICT",
        "Fix them (blocks logic function conflicts <path>), push, then deploy again.");
    }
    commitFirst = copy.files.some((file) => file.status !== "unchanged");
    commitId = copy.headCommitId ?? copy.baseCommitId ?? undefined;
    if (!commitFirst && !commitId) {
      throw new CliActionableError("Nothing to deploy: the project has no commit yet.", "FN_NOT_FOUND", "Create a function (blocks logic function create <id>) or push files first.");
    }
  }

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, commitDraftFirst: commitFirst, commitId: commitFirst ? "(the new commit)" : commitId, wait: !noWait }, flags);
    return;
  }
  await confirmMutation(flags, commitFirst
    ? `Commit your functions draft and deploy it to project ${ctx.projectKey}.`
    : `Deploy commit ${commitId} to project ${ctx.projectKey}.`);

  if (commitFirst) {
    const done = requireCommitted(await commitWorkspace(ctx, draftVersion, message));
    // Never fall back to the older head: that would deploy code without the changes just committed.
    commitId = done.commit?.id;
  }
  if (!commitId) {
    throw new CliActionableError("The draft was committed, but the answer named no commit id, so nothing was deployed.", "function_request_failed",
      "Find the new commit (blocks logic function history), then deploy it: blocks logic function deploy --commit <id> --yes");
  }

  const { deployId } = await startDeploy(ctx, commitId);
  if (noWait) {
    writeOutput({ deployId, commitId, status: "queued", next: `blocks logic function deploys wait ${deployId} (waits and records the result in Blocks OS)` }, flags);
    return;
  }
  await finish(ctx, deployId, flags);
}

/** Goes back to the build that was live before the current one (no new build), then records it in Blocks OS. */
export async function logicFunctionRollback(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, action: "rollback to the previous successful build", wait: !booleanFlag(flags, "no-wait") }, flags);
    return;
  }
  await confirmMutation(flags, `Roll the functions of project ${ctx.projectKey} back to the previous build.`);
  const { deployId } = await startRollback(ctx);
  if (booleanFlag(flags, "no-wait")) {
    writeOutput({ deployId, kind: "rollback", status: "queued", next: `blocks logic function deploys wait ${deployId}` }, flags);
    return;
  }
  await finish(ctx, deployId, flags);
}

/** Deploys and rollbacks, newest first (status, commit, Node version, can roll back to). */
export async function logicFunctionDeploysList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const page = boundedInteger(flags, "page", 0, 0, 10000);
  const size = boundedInteger(flags, "page-size", 20, 1, 50);
  const ctx = await context(flags);
  writeOutput(await listDeploys(ctx, page, size), flags);
}

/** One deploy: status, stage, error, warnings; --log adds the build log. */
export async function logicFunctionDeploysGet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const deployId = requireArg(args[0], "deploy id", "blocks logic function deploys get <deploy-id> [--log] [--json]");
  const ctx = await context(flags);
  const record = await getDeploy(ctx, deployId);
  if (booleanFlag(flags, "log")) {
    writeOutput(flags.json ? { deployId, status: record.status, buildLog: record.buildLog ?? "" } : (record.buildLog || "(no build log)"), flags);
    return;
  }
  const { buildLog, ...rest } = record;
  writeOutput({ ...rest, hasBuildLog: Boolean(buildLog) }, flags);
}

/** Stops a deploy that waits for a build slot or builds. Nothing changes on the live version. */
export async function logicFunctionDeploysCancel(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const deployId = requireArg(args[0], "deploy id", "blocks logic function deploys cancel <deploy-id> [--yes]");
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, cancel: deployId }, flags);
    return;
  }
  await confirmMutation(flags, `Cancel deploy ${deployId}.`);
  await cancelDeploy(ctx, deployId);
  writeOutput({ deployId, cancelled: true }, flags);
}

/** Follows a deploy started with --no-wait (or by someone else) and records a success in Blocks OS. */
export async function logicFunctionDeploysWait(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const deployId = requireArg(args[0], "deploy id", "blocks logic function deploys wait <deploy-id> [--timeout <s>]");
  const ctx = await context(flags);
  await finish(ctx, deployId, flags);
}
