import { booleanFlag, stringFlag } from "../../../lib/args.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { CliActionableError } from "../../../lib/errors.js";
import {
  batchOps,
  boundedInteger,
  commitWorkspace,
  dropDraft,
  type FnContext,
  getAppSettings,
  getConflict,
  getWorkingCopy,
  getWorkspaceFile,
  mergeHead,
  planPush,
  type PushPlan,
  readLocalWorkspace,
  readSync,
  requireArg,
  requireCommitted,
  revertToCommit,
  sendBatches,
  sha256,
  SYNC_FILE,
  type SyncRecord,
  type WorkingCopy,
  workspaceDiff,
  workspaceHistory,
  writePulledFiles,
  writeSync
} from "../../../lib/function-app.js";
import { writeOutput } from "../../../lib/output.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

const DEFAULT_DIR = "functions-app";
const PULL_CONCURRENCY = 8;

async function context(flags: Record<string, string | boolean>): Promise<FnContext> {
  return { projectKey: await selectedProject(flags), flags };
}

/** The draft: version, base and head commits, files with their status, open conflicts. */
export async function logicFunctionFiles(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  writeOutput(await getWorkingCopy(ctx), flags);
}

/**
 * Writes the draft (or a commit, or the live commit) into a local folder and records what it wrote in
 * `.blocks-sync.json`, so `push` can tell local edits from changes someone else made on the server.
 */
export async function logicFunctionPull(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const dir = stringFlag(flags, "dir") || DEFAULT_DIR;
  const force = booleanFlag(flags, "force");
  const ctx = await context(flags);
  const commitId = await pullSource(ctx, stringFlag(flags, "commit") || undefined, booleanFlag(flags, "live"));

  const copy = await getWorkingCopy(ctx);
  const sync = await readSync(dir);
  guardProject(dir, sync, ctx.projectKey, force, "Pull into another --dir, or pass --force to replace it.");
  const local = await localFilesOrNone(dir);
  if (!sync && local.size > 0 && !force) {
    throw new CliActionableError(`${dir} already holds workspace files that were not pulled here.`, "FN_CONFLICT",
      "Pull into an empty --dir, or pass --force to overwrite those files.");
  }

  const fetched = await fetchFiles(ctx, await pullPaths(ctx, copy, commitId), commitId);
  const { kept, overwrite, removed } = mergePulled(fetched, local, sync, force);
  await writePulledFiles(dir, overwrite, removed);
  // Every fetched file is recorded at its server hash, kept ones too: the pull listed them, so the next push sends the
  // local copy (after a merge by hand) instead of refusing it again as a conflict.
  const hashes: Record<string, string> = {};
  for (const file of fetched) hashes[file.path] = file.hash;
  await writeSync(dir, { project: ctx.projectKey, version: copy.version, baseCommitId: commitId ?? copy.baseCommitId, files: hashes });

  writeOutput({
    dir,
    source: commitId ? { commitId } : { draftVersion: copy.version, baseCommitId: copy.baseCommitId, headCommitId: copy.headCommitId },
    written: overwrite.map((file) => file.path),
    removed,
    keptLocalEdits: kept,
    behind: copy.behind,
    conflicts: copy.conflicts,
    syncFile: `${dir}/${SYNC_FILE}`,
    ...(kept.length ? { note: "These files differ here and on the server and were kept as they are here. Merge the server change into them by hand: the next push sends your copy over the server one. Pull with --force to take the server copy." } : {})
  }, flags);
}

/** The commit to pull: --commit, the live commit with --live, or none (the draft). */
async function pullSource(ctx: FnContext, commitId: string | undefined, live: boolean): Promise<string | undefined> {
  if (!live) return commitId;
  if (commitId) throw new CliActionableError("Pass --commit or --live, not both.", "FN_BAD_REQUEST");
  const deployed = (await getAppSettings(ctx)).deployedCommitId;
  if (!deployed) throw new CliActionableError("Nothing is deployed in this project yet.", "FN_NOT_FOUND", "Pull the draft (no --live), or deploy first.");
  return deployed;
}

function guardProject(dir: string, sync: SyncRecord | undefined, projectKey: string, force: boolean, fix: string): void {
  if (sync && sync.project !== projectKey && !force) {
    throw new CliActionableError(`${dir} holds the functions of project ${sync.project}, not ${projectKey}.`, "FN_CONFLICT", fix);
  }
}

async function localFilesOrNone(dir: string): Promise<Map<string, string>> {
  try {
    return (await readLocalWorkspace(dir)).files;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return new Map<string, string>();
    throw error;
  }
}

/** The draft's files, or (for a commit) every file of it: a diff with no `from` lists them all as added. */
async function pullPaths(ctx: FnContext, copy: WorkingCopy, commitId: string | undefined): Promise<string[]> {
  if (!commitId) return copy.files.filter((file) => file.status !== "deleted").map((file) => file.path);
  const summary = await workspaceDiff(ctx, { to: commitId }, true);
  return (Array.isArray(summary) ? summary : []).map((entry) => String((entry as { path?: unknown }).path ?? "")).filter(Boolean);
}

async function fetchFiles(ctx: FnContext, paths: string[], commitId: string | undefined): Promise<Array<{ path: string; content: string; hash: string }>> {
  const fetched: Array<{ path: string; content: string; hash: string }> = [];
  for (let start = 0; start < paths.length; start += PULL_CONCURRENCY) {
    const slice = paths.slice(start, start + PULL_CONCURRENCY);
    fetched.push(...await Promise.all(slice.map((path) => getWorkspaceFile(ctx, path, commitId))));
  }
  return fetched;
}

/**
 * A file edited here since the last pull, or made here and never pulled, is kept (unless --force or it already equals
 * the server copy); a file the last pull wrote that the server no longer has is removed when it was not edited here.
 */
function mergePulled(
  fetched: Array<{ path: string; content: string; hash: string }>,
  local: Map<string, string>,
  sync: SyncRecord | undefined,
  force: boolean
): { kept: string[]; overwrite: Array<{ path: string; content: string }>; removed: string[] } {
  const pulled = sync?.files ?? {};
  const editedHere = (path: string) => {
    const mine = local.get(path);
    return mine !== undefined && (pulled[path] === undefined || sha256(mine) !== pulled[path]);
  };
  const kept: string[] = [];
  const overwrite: Array<{ path: string; content: string }> = [];
  for (const file of fetched) {
    const keep = !force && editedHere(file.path) && sha256(local.get(file.path) ?? "") !== file.hash;
    if (keep) kept.push(file.path);
    else overwrite.push(file);
  }
  const serverPaths = new Set(fetched.map((file) => file.path));
  const removed = Object.keys(pulled).filter((path) => !serverPaths.has(path) && (force || !editedHere(path)));
  return { kept, overwrite, removed };
}

/**
 * Sends local changes to the draft in batches (at most 200 changes and 2 MiB each), then optionally commits.
 * Refuses files that changed on the server since the last pull and here too, unless --force. Without a sync record
 * nothing tells local edits from server changes: a push that would overwrite or delete server files is refused
 * (FN_NO_SYNC_BASE) unless --force, and then the output lists every server file it overwrites.
 */
export async function logicFunctionPush(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const dir = stringFlag(flags, "dir") || DEFAULT_DIR;
  const force = booleanFlag(flags, "force");
  const deleteMissing = booleanFlag(flags, "delete-missing");
  const commit = booleanFlag(flags, "commit");
  const message = stringFlag(flags, "message") || undefined;
  if (message && message.length > 500) throw new CliActionableError("--message is at most 500 characters.", "FN_BAD_REQUEST");
  const ctx = await context(flags);

  const sync = await readSync(dir);
  guardProject(dir, sync, ctx.projectKey, force, "Select the right project (--project), or pass --force to push these files into this project.");
  const { files, ignored } = await readLocalWorkspace(dir);
  const copy = await getWorkingCopy(ctx);
  const plan = planPush(files, copy.files, sync, deleteMissing);
  const overwrites = refuseUnsafePush(dir, plan, copy, sync, force);

  const summary = {
    dir,
    draftVersion: copy.version,
    put: plan.ops.filter((op) => op.op === "put").map((op) => op.path),
    delete: plan.ops.filter((op) => op.op === "delete").map((op) => op.path),
    unchanged: plan.unchanged,
    onlyOnServer: plan.onlyOnServer,
    deletedOnServer: plan.deletedOnServer,
    ignored,
    batches: batchOps(plan.ops).length,
    commit,
    ...(overwrites.length > 0 ? { overwrites } : {})
  };
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, ...summary }, flags);
    return;
  }
  if (plan.ops.length === 0 && !commit) {
    writeOutput({ ...summary, pushed: false, note: "Nothing differs from the draft." }, flags);
    return;
  }

  const andCommit = commit ? " and commit" : "";
  await confirmMutation(flags, `Push ${plan.ops.length} change(s) from ${dir} to the functions draft of project ${ctx.projectKey}${andCommit}.${overwriteNote(overwrites)}`);
  const result = await sendBatches(ctx, copy.version, batchOps(plan.ops));
  const done = commit ? requireCommitted(await commitWorkspace(ctx, result.version, message)) : undefined;
  const version = done?.version ?? result.version;

  // The sync record now holds what this folder and the draft share.
  const hashes: Record<string, string> = {};
  for (const [path, content] of files) hashes[path] = sha256(content);
  await writeSync(dir, { project: ctx.projectKey, version, baseCommitId: copy.baseCommitId, files: hashes });
  writeOutput({ ...summary, pushed: true, version, findings: result.findings, ...(done ? { commit: done.commit } : {}) }, flags);
}

/**
 * Throws FN_CONFLICT (changed here and on the server since the pull) or FN_NO_SYNC_BASE (no sync record and the push
 * would overwrite or delete server files) unless --force. Returns the server files a push without a sync record overwrites.
 */
function refuseUnsafePush(dir: string, plan: PushPlan, copy: WorkingCopy, sync: SyncRecord | undefined, force: boolean): string[] {
  if (plan.conflicts.length > 0 && !force) throw conflictError(plan.conflicts);
  const overwrites = sync ? [] : serverFilesChanged(plan, copy);
  if (overwrites.length > 0 && !force) throw noSyncBaseError(dir, overwrites);
  return overwrites;
}

function overwriteNote(overwrites: string[]): string {
  return overwrites.length > 0 ? ` It overwrites ${overwrites.length} server file(s) with no sync record: ${overwrites.join(", ")}.` : "";
}

/** Server files the push would change or delete (a put on a path the draft has, or a delete). */
function serverFilesChanged(plan: PushPlan, copy: WorkingCopy): string[] {
  const onServer = new Set(copy.files.filter((file) => file.status !== "deleted").map((file) => file.path));
  return plan.ops.filter((op) => op.op === "delete" || onServer.has(op.path)).map((op) => op.path);
}

function noSyncBaseError(dir: string, overwrites: string[]): CliActionableError {
  return new CliActionableError(
    `${dir} has no ${SYNC_FILE} (it was never pulled here), so a push cannot tell your edits from changes on the server. It would overwrite ${overwrites.length} server file(s): ${overwrites.join(", ")}.`,
    "FN_NO_SYNC_BASE",
    "Pull into an empty folder first (`blocks logic function pull --dir <new folder>`), copy your edits in, then push from there. Or pass --force to overwrite these server files.",
    { overwrites }
  );
}

function conflictError(conflicts: string[]): CliActionableError {
  return new CliActionableError(
    `${conflicts.length} file(s) changed on the server since your last pull and here too: ${conflicts.join(", ")}.`,
    "FN_CONFLICT",
    "Run `blocks logic function pull` (it keeps your edits and lists them), merge by hand, then push again. --force overwrites the server copy.",
    { conflicts }
  );
}

/** Saves the draft as a new commit (message optional). A head that moved is merged; conflicts fail the commit. */
export async function logicFunctionCommit(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const message = stringFlag(flags, "message") || undefined;
  if (message && message.length > 500) throw new CliActionableError("--message is at most 500 characters.", "FN_BAD_REQUEST");
  const ctx = await context(flags);
  const copy = await getWorkingCopy(ctx);
  const changed = copy.files.filter((file) => file.status !== "unchanged").map((file) => ({ path: file.path, status: file.status }));
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, draftVersion: copy.version, behind: copy.behind, changed, message: message ?? "" }, flags);
    return;
  }
  await confirmMutation(flags, `Commit ${changed.length} changed file(s) of the functions draft.`);
  writeOutput(requireCommitted(await commitWorkspace(ctx, copy.version, message)), flags);
}

/** Changes between two commits, a commit and the draft, or the draft and its base. */
export async function logicFunctionDiff(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const from = stringFlag(flags, "from") || undefined;
  const to = stringFlag(flags, "to") || undefined;
  if (from && !to) throw new CliActionableError("--to is required with --from (a commit id or 'draft').", "FN_BAD_REQUEST");
  const ctx = await context(flags);
  writeOutput(await workspaceDiff(ctx, { from, to, path: stringFlag(flags, "path") || undefined }, booleanFlag(flags, "summary")), flags);
}

/** Commits, newest first; --path limits it to commits that touched one file. */
export async function logicFunctionHistory(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const page = boundedInteger(flags, "page", 0, 0, 10000);
  const size = boundedInteger(flags, "page-size", 20, 1, 100);
  const ctx = await context(flags);
  writeOutput(await workspaceHistory(ctx, { page, size, path: stringFlag(flags, "path") || undefined }), flags);
}

/** Drops the whole draft (or one file's changes) back to its base commit. */
export async function logicFunctionDrop(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const path = stringFlag(flags, "path") || undefined;
  const ctx = await context(flags);
  const copy = await getWorkingCopy(ctx);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, draftVersion: copy.version, path: path ?? "(whole draft)" }, flags);
    return;
  }
  await confirmMutation(flags, path ? `Drop your draft changes to ${path}.` : "Drop ALL your draft changes (back to the base commit).");
  writeOutput(await dropDraft(ctx, { expectedVersion: copy.version, ...(path ? { path } : {}) }), flags);
}

/** Merges the newest commit into the draft without committing (3-way merge; conflicts keep markers). */
export async function logicFunctionMerge(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  const copy = await getWorkingCopy(ctx);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, draftVersion: copy.version, behind: copy.behind, headCommitId: copy.headCommitId }, flags);
    return;
  }
  await confirmMutation(flags, "Merge the newest commit into your functions draft.");
  writeOutput(await mergeHead(ctx, copy.version), flags);
}

/** The three sides of one conflicting file (base, theirs, yours) and the merged text with markers. */
export async function logicFunctionConflicts(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const path = requireArg(args[0], "file path", "blocks logic function conflicts <path> [--json]");
  const ctx = await context(flags);
  writeOutput(await getConflict(ctx, path), flags);
}

/** Makes a new head commit whose files are exactly those of an older commit (history is kept). */
export async function logicFunctionRevert(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const commitId = requireArg(args[0], "commit id", "blocks logic function revert <commit-id> [--message <m>] [--yes]");
  const message = stringFlag(flags, "message") || undefined;
  const ctx = await context(flags);
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, commitId, message: message ?? `Restore version ${commitId.slice(0, 8)}` }, flags);
    return;
  }
  await confirmMutation(flags, `Make a new commit with the files of ${commitId}. Deploy it afterwards to make it live.`);
  writeOutput(await revertToCommit(ctx, commitId, message), flags);
}
