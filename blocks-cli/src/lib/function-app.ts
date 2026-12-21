import { createHash } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { integerFlag, stringFlag } from "./args.js";
import { blocksRequest } from "./api.js";
import { isRecord } from "./data-response.js";
import { BlocksApiError, CliActionableError } from "./errors.js";
import { requestContext } from "./request-context.js";

/**
 * Blocks Functions (the tenant Function App). Two back ends, one project:
 * - OS (`/logic/v4/functionapp/...`, Logic area of blocks-os-net-react): the code workspace (per-user draft, commits,
 *   merge), settings files, project settings and config, permissions panel, import/export, and the deploy result
 *   record (`POST functionapp/live`).
 * - The Function service (`/api/fn/manage/...`, blocks-functions, served by the cluster Gateway): deploys, rollback,
 *   pause/resume, status, limits, runs, logs, events, stats, rules, SDK types and playground runs (send an Action, run a
 *   schedule now). Its `x-blocks-key` is the project.
 * Both answer errors as `{ code, message[, fix, requestId] }` with `FN_*` codes.
 */
export const FUNCTION_APP_API = "/logic/v4/functionapp";
/** The Function service user API and the public function route share this prefix. */
export const FN_API = "/api/fn";

/** Workspace limits (OS `WorkspacePathRules`, `WorkspaceBatchService`). */
export const WORKSPACE_LIMITS = {
  maxFileBytes: 512 * 1024,
  maxOpsPerBatch: 200,
  maxBatchBytes: 2 * 1024 * 1024,
  maxFiles: 2000,
  maxTotalBytes: 10 * 1024 * 1024,
  maxPathLength: 200,
  maxFolderDepth: 3
} as const;

/** File name of the local sync record `logic function pull` writes; never a workspace path, so never pushed. */
export const SYNC_FILE = ".blocks-sync.json";

export const FUNCTION_ID = /^[a-z0-9][a-z0-9-]{0,62}$/;
const FOLDER_SEGMENT = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}$/;
const FUNCTION_FILE = /^functions\/(?:[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\/){0,4}([a-z0-9][a-z0-9-]{0,62})\.ts$/;
const MIDDLEWARE_FILE = /^middleware\/(?:[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\/){0,4}[A-Za-z0-9_-]{1,64}\.ts$/;
const LIB_FILE = /^lib\/(?:[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\/)*[A-Za-z0-9_-][A-Za-z0-9._-]{0,63}\.ts$/;
const FUNCTION_SETTINGS_FILE = /^\.blocks\/functions\/[a-z0-9][a-z0-9-]{0,62}\.json$/;
const MIDDLEWARE_SETTINGS_FILE = /^\.blocks\/middleware\/[A-Za-z0-9_-]{1,64}\.json$/;
const FIXED_FILES = new Set(["package.json", "init.ts", ".blocks/actions.json"]);

type Flags = Record<string, string | boolean>;
export type FnContext = { projectKey: string; flags: Flags };

// ------------------------------------------------------------------ errors --

/** Plain next steps for the codes a caller can act on, used when the answer carried no `fix`. */
const FIX_BY_CODE: Record<string, string> = {
  FN_UNAUTHORIZED: "The sign-in expired or was refused. Run `blocks login`, then `blocks use <tenantId>`, and retry.",
  FN_FORBIDDEN: "Your role in this project needs blocks-logic::function::read (reads) or blocks-logic::function::manage (changes).",
  FN_NOT_FOUND: "Check the id or path (`blocks logic function files`, `blocks logic function list`).",
  FN_BAD_REQUEST: "Fix the input named in the message and retry.",
  FN_CONFLICT: "The draft changed since it was read (another terminal or the console). Run `blocks logic function pull`, then push again.",
  FN_MERGE_CONFLICT: "Fix the conflict markers (`blocks logic function conflicts <path>`), push the fixed files, then commit again.",
  FN_TOO_LARGE: "A file is at most 512 KiB and one push batch at most 2 MiB; a workspace holds at most 2000 files and 10 MiB.",
  FN_RATE_LIMITED: "Too many calls. Wait a few seconds and retry.",
  FN_UNAVAILABLE: "The service could not answer now. Retry shortly; nothing was changed by this call.",
  FN_DEPLOY_IN_PROGRESS: "One deploy runs per project. Wait for it (`blocks logic function deploys wait <deployId>`) or cancel it (`blocks logic function deploys cancel <deployId>`).",
  FN_DEPLOY_RATE_LIMIT: "The project used its builds for this hour. Wait, or deploy a commit that was built before (same input is reused and does not count); a rollback does not count either.",
  FN_DEPLOY_NOT_CANCELLABLE: "The deploy already ended or is switching versions; it cannot be cancelled now.",
  FN_NO_PREVIOUS_VERSION: "There is no earlier successful deploy to roll back to.",
  FN_ROLLBACK_UNAVAILABLE: "The previous build is gone (trimmed). Deploy an older commit instead (`blocks logic function deploy --commit <id>`).",
  FN_DEPLOY_REPORT_REMOVED: "Only the newest deploys keep their report and lockfile.",
  FN_TENANT_PAUSED: "The function app of this project is paused. Resume it with `blocks logic function resume --all`.",
  FN_WAKING: "The function app is starting after sleep. Retry in a few seconds.",
  FN_PROJECT_NOT_READY: "The project is not set up for functions yet. Open Functions in Blocks OS once, or ask an admin.",
  FN_EVENT_NOT_REPLAYABLE: "Its input was not kept (too large or removed), so it cannot run again.",
  FN_EVENT_NOT_FAILED: "Only failed events can run again or be deleted.",
  FN_EVENT_DONE: "The event already finished.",
  FN_TOO_MANY_STREAMS: "Too many live streams are open for this project. Close one and retry.",
  network_error: "Check the network (VPN) and --api-url, then retry. For a change, read the state first: it may have been applied."
};

function fallbackCode(status: number): string {
  switch (status) {
    case 400: return "FN_BAD_REQUEST";
    case 401: return "FN_UNAUTHORIZED";
    case 403: return "FN_FORBIDDEN";
    case 404: return "FN_NOT_FOUND";
    case 409: return "FN_CONFLICT";
    case 413: return "FN_TOO_LARGE";
    case 429: return "FN_RATE_LIMITED";
    case 502:
    case 503:
    case 504: return "FN_UNAVAILABLE";
    default: return "function_request_failed";
  }
}

/**
 * Turns a failed Function call into a coded CLI error: the answer's own `code` (`FN_*`), its message, and its `fix`
 * (else a plain one for the code). `errors` keeps the HTTP status, the request id and, for FN_DEPLOY_IN_PROGRESS, the
 * running deploy. Bodies were already redacted by `blocksRequest`; tokens are never part of them.
 */
export function functionError(error: unknown, subject: string): Error {
  if (error instanceof CliActionableError) return error;
  if (error instanceof BlocksApiError) return apiFailure(error, subject);
  const message = error instanceof Error ? error.message : String(error);
  if (message.startsWith("Blocks API request failed")) {
    return new CliActionableError(`${subject}: ${message}`, "network_error", FIX_BY_CODE.network_error);
  }
  return error instanceof Error ? error : new Error(message);
}

function textField(body: Record<string, unknown>, name: string): string | undefined {
  const value = body[name];
  return typeof value === "string" && value ? value : undefined;
}

function apiFailure(error: BlocksApiError, subject: string): CliActionableError {
  const body = isRecord(error.body) ? error.body : {};
  const answered = textField(body, "code");
  const code = answered && /^\w{1,64}$/.test(answered) ? answered : fallbackCode(error.status);
  const message = textField(body, "message") ?? error.message;
  const active = isRecord(body.activeDeploy) ? body.activeDeploy : undefined;
  const details: Record<string, unknown> = { status: error.status };
  const requestId = textField(body, "requestId");
  if (requestId) details.requestId = requestId;
  if (active) details.activeDeploy = active;
  if (error.retryAfterSeconds !== undefined) details.retryAfterSeconds = error.retryAfterSeconds;
  return new CliActionableError(`${subject}: ${message}`, code, fixFor(code, textField(body, "fix"), active), details);
}

function fixFor(code: string, answered: string | undefined, active: Record<string, unknown> | undefined): string | undefined {
  if (code === "FN_DEPLOY_IN_PROGRESS" && typeof active?.deployId === "string") {
    const id = active.deployId;
    const status = typeof active.status === "string" ? active.status : "running";
    return `Deploy ${id} is ${status}. Wait: \`blocks logic function deploys wait ${id}\`; or cancel: \`blocks logic function deploys cancel ${id} --yes\`.`;
  }
  return answered ?? FIX_BY_CODE[code];
}

export async function fnCall<T>(subject: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    throw functionError(error, subject);
  }
}

// ------------------------------------------------------- OS: workspace ------

export type WorkspaceFileView = { path: string; hash: string; size: number; status: string };
export type WorkingCopy = {
  baseCommitId?: string | null;
  headCommitId?: string | null;
  version: number;
  behind: boolean;
  files: WorkspaceFileView[];
  conflicts: string[];
  notice?: string | null;
};
export type ChangeOp = { op: "put" | "delete" | "move"; path: string; content?: string; to?: string };
export type Finding = { code: string; where: string; message: string; fix: string };

export function getWorkingCopy(ctx: FnContext): Promise<WorkingCopy> {
  return fnCall("Workspace", () => blocksRequest<WorkingCopy>(`${FUNCTION_APP_API}/workspace`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET"
  }));
}

export function getWorkspaceFile(ctx: FnContext, path: string, commitId?: string): Promise<{ path: string; hash: string; content: string }> {
  return fnCall(`File '${path}'`, () => blocksRequest<{ path: string; hash: string; content: string }>(`${FUNCTION_APP_API}/workspace/file`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET",
    query: { path, commitId }
  }));
}

export async function applyChanges(ctx: FnContext, expectedVersion: number, ops: ChangeOp[]): Promise<{ version: number; findings: Finding[] }> {
  try {
    return await blocksRequest<{ version: number; findings: Finding[] }>(`${FUNCTION_APP_API}/workspace/changes`, {
      impersonatedProjectAuth: true,
      ...requestContext(ctx.flags),
      projectTenantId: ctx.projectKey,
      method: "POST",
      body: { expectedVersion, ops }
    });
  } catch (error) {
    if (isFirewallRefusal(error)) throw firewallRefusal(ops);
    throw functionError(error, "Workspace change");
  }
}

/**
 * A 403 with no Blocks body: the web application firewall in front of the API refused the request before Blocks
 * saw it (an HTML page, e.g. "Microsoft-Azure-Application-Gateway"). A Blocks refusal always has a JSON body.
 */
export function isFirewallRefusal(error: unknown): boolean {
  if (!(error instanceof BlocksApiError) || error.status !== 403) return false;
  return typeof error.body === "string" || error.body === null || error.body === undefined;
}

/** `const|let <name> = ...` followed by `export default <name>`: the shape the firewall is known to refuse. */
const FIREWALL_SHAPE = /\b(?:const|let)\s+([A-Za-z_$][\w$]*)\b[\s\S]*\bexport\s+default\s+\1\s*;?/;

export function firewallSuspects(ops: ChangeOp[]): string[] {
  return ops.filter((op) => op.op === "put" && typeof op.content === "string" && FIREWALL_SHAPE.test(op.content)).map((op) => op.path);
}

function firewallRefusal(ops: ChangeOp[]): CliActionableError {
  const suspects = firewallSuspects(ops);
  const which = suspects.length ? ` Files with that shape in this request: ${suspects.join(", ")}.` : "";
  return new CliActionableError(
    "Workspace change: the platform's web application firewall refused the upload (HTTP 403 before Blocks saw it). Nothing in this request was saved." + which,
    "FN_FIREWALL_REFUSED",
    "Known false positive: a file that declares `const|let <name> = ...` and ends with `export default <name>;`. Write the handler as `export default async function (input: <Input>, ctx: FnContext) { ... }` instead, then push again, and report the refusal to Blocks support.",
    { status: 403, ...(suspects.length ? { suspects } : {}) }
  );
}

export type CommitResult = {
  committed: boolean;
  commit?: { id: string; parentId?: string | null; message: string; createdAt: string; fileCount: number } | null;
  conflicts: string[];
  version: number;
};

export function commitWorkspace(ctx: FnContext, expectedVersion: number, message?: string): Promise<CommitResult> {
  return fnCall("Commit", () => blocksRequest<CommitResult>(`${FUNCTION_APP_API}/workspace/commit`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "POST",
    body: { message: message ?? "", expectedVersion }
  }));
}

/** A commit that came back `committed: false` merged the head with conflicts: that is a failure for the caller. */
export function requireCommitted(result: CommitResult): CommitResult {
  if (result.committed) return result;
  throw new CliActionableError(
    `Nothing was committed: someone committed first and ${result.conflicts.length} file(s) conflict (${result.conflicts.join(", ")}). The draft now holds the merge with conflict markers.`,
    "FN_MERGE_CONFLICT",
    "Run `blocks logic function pull`, fix the markers (see `blocks logic function conflicts <path>`), push, then commit again.",
    { conflicts: result.conflicts, version: result.version }
  );
}

export function workspaceDiff(ctx: FnContext, query: { from?: string; to?: string; path?: string }, summary: boolean): Promise<unknown> {
  if (summary) {
    return fnCall("Diff", () => blocksRequest<unknown>(`${FUNCTION_APP_API}/workspace/diff/summary`, {
      impersonatedProjectAuth: true,
      ...requestContext(ctx.flags),
      projectTenantId: ctx.projectKey,
      method: "GET",
      query
    }));
  }
  return fnCall("Diff", () => blocksRequest<unknown>(`${FUNCTION_APP_API}/workspace/diff`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET",
    query
  }));
}

export function workspaceHistory(ctx: FnContext, query: { page: number; size: number; path?: string }): Promise<unknown> {
  return fnCall("History", () => blocksRequest<unknown>(`${FUNCTION_APP_API}/workspace/history`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET",
    query
  }));
}

export function dropDraft(ctx: FnContext, body: { expectedVersion?: number; path?: string }): Promise<unknown> {
  return fnCall("Draft", () => blocksRequest<unknown>(`${FUNCTION_APP_API}/workspace/discard`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "POST",
    body
  }));
}

export function mergeHead(ctx: FnContext, expectedVersion: number): Promise<{ version: number; conflicts: string[] }> {
  return fnCall("Merge", () => blocksRequest<{ version: number; conflicts: string[] }>(`${FUNCTION_APP_API}/workspace/update`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "POST",
    body: { expectedVersion }
  }));
}

export function getConflict(ctx: FnContext, path: string): Promise<unknown> {
  return fnCall(`Conflict '${path}'`, () => blocksRequest<unknown>(`${FUNCTION_APP_API}/workspace/conflicts`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET",
    query: { path }
  }));
}

export function revertToCommit(ctx: FnContext, commitId: string, message?: string): Promise<CommitResult> {
  return fnCall(`Commit '${commitId}'`, () => blocksRequest<CommitResult>(`${FUNCTION_APP_API}/workspace/versions/${encodeURIComponent(commitId)}/restore`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "POST",
    body: message ? { message } : {}
  }));
}

// ------------------------------------------------- OS: settings and more ----

export type AppSettings = {
  tenantId: string;
  version: number;
  config: Record<string, string>;
  secretNames: string[];
  pausedFunctions: string[];
  deployedCommitId?: string | null;
  previousCommitId?: string | null;
  webSocketsEnabled: boolean;
  workflowStepEnabled: boolean;
  liveDeployId?: string | null;
};

export function getAppSettings(ctx: FnContext): Promise<AppSettings> {
  return fnCall("Function settings", () => blocksRequest<AppSettings>(`${FUNCTION_APP_API}/settings`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET"
  }));
}

/**
 * `PUT functionapp/settings`: a field left out (null) is kept; a list that is sent replaces the stored list. With
 * `expectedVersion` a newer stored version answers 409 FN_CONFLICT and nothing is written.
 */
export function updateAppSettings(ctx: FnContext, change: {
  secretNames?: string[];
  pausedFunctions?: string[];
  webSocketsEnabled?: boolean;
  workflowStepEnabled?: boolean;
  expectedVersion?: number;
}): Promise<AppSettings> {
  return fnCall("Function settings", () => blocksRequest<AppSettings>(`${FUNCTION_APP_API}/settings`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "PUT",
    body: change
  }));
}

export function setConfigValue(ctx: FnContext, key: string, value: string, expectedVersion?: number): Promise<AppSettings> {
  return fnCall(`Config '${key}'`, () => blocksRequest<AppSettings>(`${FUNCTION_APP_API}/settings/config/${encodeURIComponent(key)}`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "PUT",
    body: { value, expectedVersion }
  }));
}

export function removeConfigValue(ctx: FnContext, key: string, expectedVersion?: number): Promise<AppSettings> {
  return fnCall(`Config '${key}'`, () => blocksRequest<AppSettings>(`${FUNCTION_APP_API}/settings/config/${encodeURIComponent(key)}`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "DELETE",
    query: { expectedVersion }
  }));
}

export function configStatus(ctx: FnContext, names: string[], secrets: string[]): Promise<unknown> {
  return fnCall("Config status", () => blocksRequest<unknown>(`${FUNCTION_APP_API}/config-status`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET",
    query: { names: names.join(",") || undefined, secrets: secrets.join(",") || undefined }
  }));
}

export function liveFunctions(ctx: FnContext): Promise<unknown> {
  return fnCall("Live functions", () => blocksRequest<unknown>(`${FUNCTION_APP_API}/functions`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET"
  }));
}

export function getPlan(ctx: FnContext): Promise<unknown> {
  return fnCall("Plan", () => blocksRequest<unknown>(`${FUNCTION_APP_API}/plan`, {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "GET"
  }));
}

export function accessPanel(ctx: FnContext, functionId: string, part: "panel" | "roles" | "users", query: Record<string, string | number | undefined>): Promise<Record<string, unknown>> {
  const subject = `Access of function '${functionId}'`;
  const id = encodeURIComponent(functionId);
  if (part === "roles") {
    return fnCall(subject, () => blocksRequest<Record<string, unknown>>(`${FUNCTION_APP_API}/functions/${id}/access/roles`, {
      impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query
    }));
  }
  if (part === "users") {
    return fnCall(subject, () => blocksRequest<Record<string, unknown>>(`${FUNCTION_APP_API}/functions/${id}/access/users`, {
      impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query
    }));
  }
  return fnCall(subject, () => blocksRequest<Record<string, unknown>>(`${FUNCTION_APP_API}/functions/${id}/access`, {
    impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query
  }));
}

export function exportSummary(ctx: FnContext, version?: string): Promise<Record<string, unknown>> {
  return fnCall("Export", () => blocksRequest<Record<string, unknown>>(`${FUNCTION_APP_API}/transfer/export/summary`, {
    impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query: { version }
  }));
}

export function exportZip(ctx: FnContext, version?: string): Promise<Uint8Array> {
  return fnCall("Export", () => blocksRequest<Uint8Array>(`${FUNCTION_APP_API}/transfer/export`, {
    impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query: { version }, responseType: "bytes"
  }));
}

export function importPreview(ctx: FnContext, fileName: string, bytes: Uint8Array<ArrayBuffer>): Promise<Record<string, unknown>> {
  const form = new FormData();
  form.append("file", new Blob([bytes], { type: "application/zip" }), fileName);
  return fnCall("Import", () => blocksRequest<Record<string, unknown>>(`${FUNCTION_APP_API}/transfer/import/zip`, {
    impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST", body: form
  }));
}

export function importApply(ctx: FnContext, previewId: string, body: Record<string, unknown>): Promise<Record<string, unknown>> {
  return fnCall("Import", () => blocksRequest<Record<string, unknown>>(`${FUNCTION_APP_API}/transfer/import/${encodeURIComponent(previewId)}/apply`, {
    impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST", body
  }));
}

// ---------------------------------------------------- Function service -----

export type DeployRecord = {
  deployId: string;
  kind: "deploy" | "rollback";
  buildId?: string;
  commitId?: string;
  nodeVersion?: string;
  status: "queued" | "running" | "succeeded" | "failed" | "superseded" | "cancelled";
  stage: string;
  createdAt: string;
  updatedAt: string;
  error?: { code: string; message: string; fix: string };
  warnings?: Array<{ code: string; message: string; fix: string }>;
  buildLog?: string;
  queuePosition?: number;
  trimmed?: boolean;
  report?: unknown;
  rollout?: unknown;
};

export type DeployListItem = { deployId: string; kind: string; buildId?: string; commitId?: string; status: string; canRollback?: boolean };

export function startDeploy(ctx: FnContext, commitId: string): Promise<{ deployId: string }> {
  return fnCall("Deploy", () => blocksRequest<{ deployId: string }>(`${FN_API}/manage/deploys`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST", body: { commitId }
  }));
}

export function startRollback(ctx: FnContext): Promise<{ deployId: string }> {
  return fnCall("Rollback", () => blocksRequest<{ deployId: string }>(`${FN_API}/manage/rollback`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST"
  }));
}

export function listDeploys(ctx: FnContext, page: number, size: number): Promise<{ items: DeployListItem[]; total: number }> {
  return fnCall("Deploys", () => blocksRequest<{ items: DeployListItem[]; total: number }>(`${FN_API}/manage/deploys`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query: { page, size }
  }));
}

export function getDeploy(ctx: FnContext, deployId: string): Promise<DeployRecord> {
  return fnCall(`Deploy '${deployId}'`, () => blocksRequest<DeployRecord>(`${FN_API}/manage/deploys/${encodeURIComponent(deployId)}`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET"
  }));
}

export function cancelDeploy(ctx: FnContext, deployId: string): Promise<unknown> {
  return fnCall(`Deploy '${deployId}'`, () => blocksRequest<unknown>(`${FN_API}/manage/deploys/${encodeURIComponent(deployId)}/cancel`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST"
  }));
}

export function deployLockfile(ctx: FnContext, deployId: string): Promise<string> {
  return fnCall(`Lockfile of '${deployId}'`, () => blocksRequest<string>(`${FN_API}/manage/deploys/${encodeURIComponent(deployId)}/lockfile`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", responseType: "text"
  }));
}

export function pauseApp(ctx: FnContext, pause: boolean): Promise<unknown> {
  if (pause) {
    return fnCall("Pause", () => blocksRequest<unknown>(`${FN_API}/manage/pause`, {
      functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST"
    }));
  }
  return fnCall("Resume", () => blocksRequest<unknown>(`${FN_API}/manage/resume`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST"
  }));
}

/** The read-only GETs of the service user API, by name. */
export const SERVICE_READS = ["status", "limits", "runs", "logs", "events", "stats", "stats/daily", "deploys", "rules", "sdk-types"] as const;
export type ServiceRead = (typeof SERVICE_READS)[number];

export function serviceRead<T = unknown>(ctx: FnContext, what: ServiceRead, query?: Record<string, string | number | undefined>): Promise<T> {
  const options = { functionAuth: "manage" as const, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query };
  switch (what) {
    case "status": return fnCall("Status", () => blocksRequest<T>(`${FN_API}/manage/status`, { ...options, method: "GET" }));
    case "limits": return fnCall("Limits", () => blocksRequest<T>(`${FN_API}/manage/limits`, { ...options, method: "GET" }));
    case "runs": return fnCall("Runs", () => blocksRequest<T>(`${FN_API}/manage/runs`, { ...options, method: "GET" }));
    case "logs": return fnCall("Logs", () => blocksRequest<T>(`${FN_API}/manage/logs`, { ...options, method: "GET" }));
    case "events": return fnCall("Events", () => blocksRequest<T>(`${FN_API}/manage/events`, { ...options, method: "GET" }));
    case "stats": return fnCall("Stats", () => blocksRequest<T>(`${FN_API}/manage/stats`, { ...options, method: "GET" }));
    case "stats/daily": return fnCall("Daily stats", () => blocksRequest<T>(`${FN_API}/manage/stats/daily`, { ...options, method: "GET" }));
    case "deploys": return fnCall("Deploys", () => blocksRequest<T>(`${FN_API}/manage/deploys`, { ...options, method: "GET" }));
    case "rules": return fnCall("Rules", () => blocksRequest<T>(`${FN_API}/manage/rules`, { ...options, method: "GET" }));
    case "sdk-types": return fnCall("SDK types", () => blocksRequest<T>(`${FN_API}/manage/sdk-types`, { ...options, method: "GET" }));
  }
}

/** Playground (blocks-functions `POST manage/playground/action`): a test Action to a deployed function, as a real one arrives. */
export function playgroundAction(ctx: FnContext, body: { functionId: string; action: string; payload?: string }): Promise<{ requestId: string }> {
  return fnCall(`Action '${body.action}'`, () => blocksRequest<{ requestId: string }>(`${FN_API}/manage/playground/action`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST", body
  }));
}

/** Playground (blocks-functions `POST manage/playground/schedule`): runs one schedule of a deployed function now. */
export function playgroundSchedule(ctx: FnContext, body: { functionId: string; index?: number }): Promise<{ requestId: string }> {
  return fnCall(`Schedule of '${body.functionId}'`, () => blocksRequest<{ requestId: string }>(`${FN_API}/manage/playground/schedule`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST", body
  }));
}

export function getRun(ctx: FnContext, requestId: string): Promise<unknown> {
  return fnCall(`Run '${requestId}'`, () => blocksRequest<unknown>(`${FN_API}/manage/runs/${encodeURIComponent(requestId)}`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET"
  }));
}

export function getRunLogs(ctx: FnContext, requestId: string, after?: number): Promise<unknown> {
  return fnCall(`Run '${requestId}'`, () => blocksRequest<unknown>(`${FN_API}/manage/runs/${encodeURIComponent(requestId)}/logs`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET", query: { after }
  }));
}

export function getEvent(ctx: FnContext, eventId: string): Promise<unknown> {
  return fnCall(`Event '${eventId}'`, () => blocksRequest<unknown>(`${FN_API}/manage/events/${encodeURIComponent(eventId)}`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "GET"
  }));
}

export function replayEvent(ctx: FnContext, eventId: string): Promise<unknown> {
  return fnCall(`Event '${eventId}'`, () => blocksRequest<unknown>(`${FN_API}/manage/events/${encodeURIComponent(eventId)}/replay`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST"
  }));
}

export function deleteEvent(ctx: FnContext, eventId: string): Promise<unknown> {
  return fnCall(`Event '${eventId}'`, () => blocksRequest<unknown>(`${FN_API}/manage/events/${encodeURIComponent(eventId)}`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "DELETE"
  }));
}

export function clearFailedEvents(ctx: FnContext): Promise<unknown> {
  return fnCall("Failed events", () => blocksRequest<unknown>(`${FN_API}/manage/events`, {
    functionAuth: "manage", ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "DELETE", query: { status: "failed" }
  }));
}

// ------------------------------------------------------- deploy follow-up --

const TERMINAL = new Set(["succeeded", "failed", "superseded", "cancelled"]);

const sleep = (ms: number) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));

const MAX_POLL_BACKOFF_MS = 30_000;
const MAX_RETRY_AFTER_MS = 120_000;
/** Answers that only mean "busy or not reachable now": the deploy goes on, so the wait keeps asking. */
const BUSY_STATUSES = new Set([429, 502, 503, 504]);

/** The failure to keep polling through (network drop, 429, 502-504), with the wait the server asked for; else undefined. */
function pollRetryOf(error: unknown): { retryAfterMs?: number; text: string } | undefined {
  if (!(error instanceof CliActionableError)) return undefined;
  const details = isRecord(error.errors) ? error.errors : {};
  const status = typeof details.status === "number" ? details.status : 0;
  if (error.code !== "network_error" && !BUSY_STATUSES.has(status)) return undefined;
  const seconds = typeof details.retryAfterSeconds === "number" ? details.retryAfterSeconds : undefined;
  return { ...(seconds === undefined ? {} : { retryAfterMs: Math.min(seconds * 1000, MAX_RETRY_AFTER_MS) }), text: error.message };
}

/**
 * Polls a deploy until it ends or the time is up (then FN_DEPLOY_WAIT_TIMEOUT: the deploy keeps going). A network drop,
 * 429 or 502-504 (also a paused or waking project) does not stop it: it waits longer each time (up to 30 s) and at least
 * the `Retry-After` the server sent. Any other failure (401, 403, 404, ...) stops it.
 */
export async function waitForDeploy(ctx: FnContext, deployId: string, timeoutSeconds: number, intervalMs: number): Promise<DeployRecord> {
  const deadline = Date.now() + timeoutSeconds * 1000;
  let busyAnswers = 0;
  let lastProblem: string | undefined;
  for (;;) {
    let record: DeployRecord | undefined;
    let pause = intervalMs;
    try {
      record = await getDeploy(ctx, deployId);
      busyAnswers = 0;
      lastProblem = undefined;
    } catch (error) {
      const retry = pollRetryOf(error);
      if (!retry) throw error;
      busyAnswers += 1;
      lastProblem = retry.text;
      pause = Math.max(retry.retryAfterMs ?? 0, Math.min(intervalMs * 2 ** busyAnswers, MAX_POLL_BACKOFF_MS));
    }
    if (record && TERMINAL.has(record.status)) return record;
    if (Date.now() >= deadline) {
      const lastAnswer = lastProblem ? ` Last answer: ${lastProblem}` : "";
      throw new CliActionableError(
        `Deploy ${deployId} is still ${record?.status ?? "running"} (${record?.stage ?? "unknown stage"}) after ${timeoutSeconds}s. It keeps going on the server.${lastAnswer}`,
        "FN_DEPLOY_WAIT_TIMEOUT",
        `Follow it with \`blocks logic function deploys wait ${deployId}\` (that also records the result), or cancel it with \`blocks logic function deploys cancel ${deployId} --yes\`.`,
        { deployId, status: record?.status, stage: record?.stage, queuePosition: record?.queuePosition }
      );
    }
    await sleep(Math.min(pause, Math.max(0, deadline - Date.now())));
  }
}

/**
 * After a succeeded deploy or rollback, OS must learn the live commit (`POST functionapp/live`): Actions route by
 * it, and function permissions are reconciled there. A repeat for the same deploy changes nothing. Retried after
 * 1 s, 3 s and 10 s on a network error, 5xx, 409 or 429 (a 400/404 is final), as the console does; when it still
 * fails it throws, and `finish` (deploy.ts) turns that into a warning: the deploy itself is live and good, so the
 * command exits 0 and says to run `deploys wait <id>` (it records an ended deploy).
 */
export async function recordLive(ctx: FnContext, record: DeployRecord, delays: number[] = [1000, 3000, 10000]): Promise<{ recorded: boolean; commitId?: string; reason?: string }> {
  const commitId = await commitOfDeploy(ctx, record);
  if (!commitId) return { recorded: false, reason: "The commit of this deploy is unknown; Blocks OS catches up when its Functions page opens." };
  const lockfile = record.kind === "deploy" ? await optionalLockfile(ctx, record.deployId) : undefined;
  const body = { deployId: record.deployId, kind: record.kind, commitId, ...(lockfile ? { lockfile } : {}) };
  for (let attempt = 0; ; attempt += 1) {
    try {
      await blocksRequest<unknown>(`${FUNCTION_APP_API}/live`, {
        impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey, method: "POST", body
      });
      return { recorded: true, commitId };
    } catch (error) {
      if (!retryableRecordError(error) || attempt >= delays.length) throw functionError(error, `Recording deploy ${record.deployId} in Blocks OS`);
      await sleep(delays[attempt]);
    }
  }
}

/** The commit a deploy built; for a rollback without one, the commit of the deploy with the same build. */
async function commitOfDeploy(ctx: FnContext, record: DeployRecord): Promise<string | undefined> {
  if (record.commitId) return record.commitId;
  if (record.kind !== "rollback" || !record.buildId) return undefined;
  const list = await listDeploys(ctx, 0, 50);
  return list.items.find((item) => item.buildId === record.buildId && item.commitId)?.commitId;
}

/** The build's lockfile; optional: without it the next build resolves the packages again. */
async function optionalLockfile(ctx: FnContext, deployId: string): Promise<string | undefined> {
  try {
    return await deployLockfile(ctx, deployId);
  } catch {
    return undefined;
  }
}

function retryableRecordError(error: unknown): boolean {
  const status = error instanceof BlocksApiError ? error.status : 0;
  return status === 0 || status === 409 || status === 429 || status >= 500;
}

/** A failed/cancelled deploy as a coded error with its build log hint. */
export function deployFailure(record: DeployRecord): CliActionableError {
  const cancelled = record.status === "cancelled";
  const code = record.error?.code ?? (cancelled ? "FN_DEPLOY_CANCELLED" : "FN_DEPLOY_FAILED");
  const message = record.error?.message ?? `Deploy ${record.deployId} ended as ${record.status}.`;
  const logHint = `Read the build log: \`blocks logic function deploys get ${record.deployId} --log\`.`;
  const fix = record.error?.fix ?? (cancelled ? "Nothing changed; deploy again when ready." : logHint);
  return new CliActionableError(`Deploy ${record.deployId} ${record.status}: ${message}`, code, fix, {
    deployId: record.deployId,
    status: record.status,
    stage: record.stage,
    warnings: record.warnings ?? []
  });
}

/** What a deploy command prints: the record without the long texts, plus what was recorded in OS. */
export function deploySummary(record: DeployRecord, extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    deployId: record.deployId,
    kind: record.kind,
    status: record.status,
    stage: record.stage,
    commitId: record.commitId,
    buildId: record.buildId,
    nodeVersion: record.nodeVersion,
    warnings: record.warnings ?? [],
    ...extra
  };
}

// --------------------------------------------------------- local workspace --

export function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export function byteSize(content: string): number {
  return Buffer.byteLength(content, "utf8");
}

/** Why a path cannot be written to the workspace (same rules as OS `WorkspacePathRules.Problem`), or undefined. */
export function workspacePathProblem(path: string): string | undefined {
  if (!path || path.length > WORKSPACE_LIMITS.maxPathLength) return `A path is 1 to ${WORKSPACE_LIMITS.maxPathLength} characters.`;
  if (path.includes("..") || path.includes("\\") || path.startsWith("/")) return "No '..', '\\' or leading '/' in a path.";
  if (FIXED_FILES.has(path)) return undefined;
  const ok = FUNCTION_FILE.test(path) || MIDDLEWARE_FILE.test(path) || LIB_FILE.test(path)
    || FUNCTION_SETTINGS_FILE.test(path) || MIDDLEWARE_SETTINGS_FILE.test(path);
  if (!ok) return "Not a workspace file: functions/[folders/]<id>.ts, middleware/[folders/]<name>.ts, lib/**/<name>.ts, init.ts, package.json, .blocks/functions/<id>.json, .blocks/middleware/<name>.json or .blocks/actions.json.";
  const top = path.startsWith("functions/") || path.startsWith("middleware/");
  if (top && path.split("/").length - 2 > WORKSPACE_LIMITS.maxFolderDepth) return "At most 3 folders under functions/ and middleware/ (functions/a/b/c/<id>.ts).";
  return undefined;
}

/** The function id of `functions/**\/<id>.ts`, or undefined. */
export function functionIdOfPath(path: string): string | undefined {
  return FUNCTION_FILE.exec(path)?.[1];
}

export function validFolder(folder: string): boolean {
  const parts = folder.split("/").filter(Boolean);
  return parts.length <= WORKSPACE_LIMITS.maxFolderDepth && parts.every((part) => FOLDER_SEGMENT.test(part));
}

export type SyncRecord = { project: string; version: number; baseCommitId?: string | null; files: Record<string, string> };

export async function readSync(dir: string): Promise<SyncRecord | undefined> {
  try {
    const parsed: unknown = JSON.parse(await readFile(join(dir, SYNC_FILE), "utf8"));
    if (isRecord(parsed) && typeof parsed.project === "string" && isRecord(parsed.files)) return parsed as unknown as SyncRecord;
    return undefined;
  } catch {
    return undefined;
  }
}

export async function writeSync(dir: string, record: SyncRecord): Promise<void> {
  await mkdir(dir, { recursive: true });
  await writeFile(join(dir, SYNC_FILE), `${JSON.stringify(record, null, 2)}\n`);
}

const SKIPPED_DIRS = new Set(["node_modules", ".git", "dist"]);

/**
 * Every file under `dir` as a workspace path, with its text. Folders that are never workspace content
 * (node_modules, .git, dist, dot-folders other than .blocks) are skipped; files that fail the path rules are
 * returned in `ignored`, never sent.
 */
export async function readLocalWorkspace(dir: string): Promise<{ files: Map<string, string>; ignored: string[] }> {
  const files = new Map<string, string>();
  const ignored: string[] = [];
  const root = resolve(dir);
  const walk = async (current: string): Promise<void> => {
    for (const entry of await readdir(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      const rel = relative(root, full).split(sep).join("/");
      if (entry.isDirectory()) {
        if (isWorkspaceFolder(entry.name, rel)) await walk(full);
      } else if (entry.isFile() && rel !== SYNC_FILE) {
        await readWorkspaceFile(full, rel, files, ignored);
      }
    }
  };
  await walk(root);
  ignored.sort((a, b) => a.localeCompare(b));
  return { files, ignored };
}

function isWorkspaceFolder(name: string, rel: string): boolean {
  return !SKIPPED_DIRS.has(name) && (rel === ".blocks" || !name.startsWith("."));
}

async function readWorkspaceFile(full: string, rel: string, files: Map<string, string>, ignored: string[]): Promise<void> {
  if (workspacePathProblem(rel)) {
    ignored.push(rel);
    return;
  }
  const info = await stat(full);
  if (info.size > WORKSPACE_LIMITS.maxFileBytes) {
    throw new CliActionableError(`${rel} is ${info.size} bytes; a workspace file is at most 512 KiB.`, "FN_TOO_LARGE",
      "Split the file (move shared code to lib/) and push again. Nothing was sent.");
  }
  files.set(rel, await readFile(full, "utf8"));
}

export type PushPlan = {
  ops: ChangeOp[];
  unchanged: number;
  /** Changed on the server since the last pull and also changed here: pushing would overwrite the other change. */
  conflicts: string[];
  /** On the server, not here, and not from the last pull (someone added them): kept. */
  onlyOnServer: string[];
  /** Pulled, unchanged here, and deleted on the server since: not sent again (the next pull removes them here). */
  deletedOnServer: string[];
};

/**
 * What a push sends. A server file the last pull wrote that is gone locally is deleted; a server file the last pull
 * never saw is kept (listed in onlyOnServer) unless `deleteMissing`. A file whose server hash moved since the pull
 * while the local copy also changed is a conflict. A pulled file deleted on the server since is not sent again when it
 * is unchanged here (deletedOnServer), and is a conflict when it was edited here.
 */
export function planPush(local: Map<string, string>, server: WorkspaceFileView[], sync: SyncRecord | undefined, deleteMissing: boolean): PushPlan {
  const serverByPath = new Map(server.filter((file) => file.status !== "deleted").map((file) => [file.path, file.hash]));
  const pulled = sync?.files ?? {};
  const plan: PushPlan = { ops: [], unchanged: 0, conflicts: [], onlyOnServer: [], deletedOnServer: [] };
  const byPath = ([a]: [string, string], [b]: [string, string]) => a.localeCompare(b);

  for (const [path, content] of [...local].sort(byPath)) {
    addLocal(plan, path, content, localChange(sha256(content), serverByPath.get(path), sync ? pulled[path] : undefined, Boolean(sync)));
  }
  for (const [path, serverHash] of [...serverByPath].sort(byPath)) {
    if (!local.has(path)) addMissing(plan, path, deleteMissing ? "delete" : missingHere(serverHash, pulled[path]));
  }
  return plan;
}

function addLocal(plan: PushPlan, path: string, content: string, kind: ReturnType<typeof localChange>): void {
  if (kind === "unchanged") plan.unchanged += 1;
  else if (kind === "deletedOnServer") plan.deletedOnServer.push(path);
  else {
    if (kind === "conflict") plan.conflicts.push(path);
    plan.ops.push({ op: "put", path, content });
  }
}

function addMissing(plan: PushPlan, path: string, kind: ReturnType<typeof missingHere>): void {
  if (kind === "delete") plan.ops.push({ op: "delete", path });
  else if (kind === "onlyOnServer") plan.onlyOnServer.push(path);
  else plan.conflicts.push(path);
}

/** A server file that is not here: deleted when the last pull wrote it unchanged, kept when never pulled, else a conflict. */
function missingHere(serverHash: string, pulledHash: string | undefined): "delete" | "onlyOnServer" | "conflict" {
  if (pulledHash === serverHash) return "delete";
  return pulledHash === undefined ? "onlyOnServer" : "conflict";
}

/** What a push does with one local file: nothing (same as the server, or deleted there and unchanged here), or a put (a conflict when the other side changed too). */
function localChange(hash: string, serverHash: string | undefined, pulledHash: string | undefined, synced: boolean): "unchanged" | "deletedOnServer" | "conflict" | "put" {
  if (serverHash === hash) return "unchanged";
  if (!synced) return "put";
  if (serverHash === undefined) {
    if (pulledHash === undefined) return "put";
    return hash === pulledHash ? "deletedOnServer" : "conflict";
  }
  return changedOnServer(pulledHash, serverHash, hash) ? "conflict" : "put";
}

/** The server copy moved since the pull (or was never pulled) while the local copy differs from it too. */
function changedOnServer(pulledHash: string | undefined, serverHash: string, localHash: string): boolean {
  if (pulledHash === undefined) return true;
  return serverHash !== pulledHash && localHash !== pulledHash;
}

/** Splits ops into batches of at most 200 ops and 2 MiB of content (the server's batch limits). */
export function batchOps(ops: ChangeOp[]): ChangeOp[][] {
  const batches: ChangeOp[][] = [];
  let current: ChangeOp[] = [];
  let bytes = 0;
  for (const op of ops) {
    const size = op.content ? byteSize(op.content) : 0;
    if (current.length > 0 && (current.length >= WORKSPACE_LIMITS.maxOpsPerBatch || bytes + size > WORKSPACE_LIMITS.maxBatchBytes)) {
      batches.push(current);
      current = [];
      bytes = 0;
    }
    current.push(op);
    bytes += size;
  }
  if (current.length > 0) batches.push(current);
  return batches;
}

/**
 * Sends the batches in order, each on the version the previous one returned. A failing batch stops the push; the
 * error names what was applied (those files are in the draft) and what was not.
 */
export async function sendBatches(ctx: FnContext, version: number, batches: ChangeOp[][]): Promise<{ version: number; findings: Finding[] }> {
  const findings: Finding[] = [];
  const applied: string[] = [];
  let current = version;
  for (const [index, batch] of batches.entries()) {
    try {
      const result = await applyChanges(ctx, current, batch);
      current = result.version;
      findings.push(...(result.findings ?? []));
      applied.push(...batch.map((op) => op.path));
    } catch (error) {
      const cause = error instanceof CliActionableError ? error : functionError(error, "Push");
      const notApplied = batches.slice(index).flat().map((op) => op.path);
      if (applied.length === 0) throw cause;
      throw new CliActionableError(
        `Push stopped after ${applied.length} of ${applied.length + notApplied.length} change(s): ${cause.message}`,
        cause instanceof CliActionableError ? cause.code : "function_request_failed",
        pushRetryHint(cause),
        { applied, notApplied, version: current }
      );
    }
  }
  return { version: current, findings };
}

function pushRetryHint(cause: Error): string {
  const base = "The applied files are in your draft. Fix the cause, then run `blocks logic function push` again: it sends only what still differs.";
  return cause instanceof CliActionableError && cause.nextStep ? `${base} ${cause.nextStep}` : base;
}

/** Writes server files into `dir`; removes files the last pull wrote that the server no longer has (if unchanged here). */
export async function writePulledFiles(dir: string, files: Array<{ path: string; content: string }>, removed: string[]): Promise<void> {
  const root = resolve(dir);
  for (const file of files) {
    const target = resolve(root, file.path);
    if (!target.startsWith(root + sep)) throw new CliActionableError(`Refusing to write outside ${root}: ${file.path}`, "FN_BAD_REQUEST");
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, file.content);
  }
  for (const path of removed) {
    const target = resolve(root, path);
    if (target.startsWith(root + sep)) await rm(target, { force: true });
  }
}

// ------------------------------------------------------------------ flags --

export function requireArg(value: string | undefined, label: string, usage: string): string {
  if (!value?.trim()) throw new CliActionableError(`Missing ${label}.`, "missing_argument", `Usage: ${usage}`);
  return value.trim();
}

export function requireFunctionId(value: string | undefined, usage: string): string {
  const id = requireArg(value, "function id", usage);
  if (!FUNCTION_ID.test(id)) {
    throw new CliActionableError(`'${id}' is not a function id: lower-case letters, digits and '-', starting with a letter or digit, at most 63 characters.`, "FN_BAD_REQUEST", `Usage: ${usage}`);
  }
  return id;
}

export function isoTime(flags: Flags, name: string): string | undefined {
  const raw = stringFlag(flags, name);
  if (!raw) return undefined;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) throw new CliActionableError(`--${name} must be an ISO date/time (got '${raw}').`, "FN_BAD_REQUEST");
  return parsed.toISOString();
}

export function boundedInteger(flags: Flags, name: string, fallback: number, min: number, max: number): number {
  const value = integerFlag(flags, name, fallback);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new CliActionableError(`--${name} must be a whole number from ${min} to ${max}.`, "FN_BAD_REQUEST");
  }
  return value;
}

export function pickOne(raw: string, allowed: readonly string[], flag: string): string {
  const match = allowed.find((value) => value.toLowerCase() === raw.trim().toLowerCase());
  if (!match) throw new CliActionableError(`--${flag} must be one of: ${allowed.join(", ")} (got '${raw}').`, "FN_BAD_REQUEST");
  return match;
}

/** Every value of a repeatable flag (`--route "GET /a" --route "POST /b"`); parseFlags keeps only the last. */
export function collectRepeated(argv: string[], name: string): string[] {
  const values: string[] = [];
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === `--${name}`) {
      const next = argv[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        values.push(next);
        i += 1;
      }
    } else if (token.startsWith(`--${name}=`)) {
      values.push(token.slice(name.length + 3));
    }
  }
  return values;
}

/** `KEY=VALUE` pairs of a repeatable flag. */
export function pairs(values: string[], flag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of values) {
    const at = entry.indexOf("=");
    if (at <= 0) throw new CliActionableError(`--${flag} must be NAME=VALUE (got '${entry}').`, "FN_BAD_REQUEST");
    out[entry.slice(0, at).trim()] = entry.slice(at + 1);
  }
  return out;
}

export function intervalMs(flags: Flags): number {
  return boundedInteger(flags, "interval-ms", 3000, 200, 60000);
}

/** The text without leading and trailing slashes (no regex: a long run of slashes stays linear). */
export function trimSlashes(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && value[start] === "/") start += 1;
  while (end > start && value[end - 1] === "/") end -= 1;
  return value.slice(start, end);
}
