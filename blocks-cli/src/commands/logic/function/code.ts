import { randomInt } from "node:crypto";
import { booleanFlag, optionalBooleanFlag, stringFlag } from "../../../lib/args.js";
import { blocksRequest } from "../../../lib/api.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { isRecord } from "../../../lib/data-response.js";
import { BlocksApiError, CliActionableError } from "../../../lib/errors.js";
import {
  accessPanel,
  applyChanges,
  boundedInteger,
  type ChangeOp,
  collectRepeated,
  type FnContext,
  fnCall,
  functionIdOfPath,
  getWorkingCopy,
  getWorkspaceFile,
  liveFunctions,
  pickOne,
  requireArg,
  requireFunctionId,
  trimSlashes,
  validFolder
} from "../../../lib/function-app.js";
import { listFlag } from "../../../lib/json-flag.js";
import { writeOutput } from "../../../lib/output.js";
import { requestContext } from "../../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

const TRIGGERS = ["http", "action", "schedule", "websocket"] as const;
const ROUTE_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"] as const;
const SUFFIX_CHARS = "abcdefghijklmnopqrstuvwxyz0123456789";
const PERMISSION_TRIES = 3;

async function context(flags: Record<string, string | boolean>): Promise<FnContext> {
  return { projectKey: await selectedProject(flags), flags };
}

const settingsPath = (id: string) => `.blocks/functions/${id}.json`;

/**
 * The starter handler. It is a default-exported function declaration on purpose: the web application firewall in
 * front of the API refuses a file with `const|let <name> = ...` and `export default <name>` (HTTP 403), which would
 * make `create` itself fail.
 */
export function starterSource(id: string): string {
  return `/** ${id}: answers a call to /api/fn/${id}. Change it as you need. */
export default async function (input: unknown, ctx: FnContext) {
  ctx.log.info('called', { method: ctx.request.method });
  return { ok: true, input };
}
`;
}

/** `fn::<id>::<8 random [a-z0-9]>`, the console's resource for a Private function. Never changes after it is made. */
export function newPermissionResource(functionId: string): string {
  let suffix = "";
  for (let i = 0; i < 8; i += 1) suffix += SUFFIX_CHARS[randomInt(SUFFIX_CHARS.length)];
  return `fn::${functionId}::${suffix}`;
}

/**
 * Creates the IAM permission of a Private function through IAM's own `permissions/create` (as the console does): type
 * Endpoint, group `fn`, no roles (nobody can call it until a role gets it). A taken name picks a new suffix (3 tries).
 */
async function createFunctionPermission(ctx: FnContext, functionId: string): Promise<string> {
  for (let attempt = 0; attempt < PERMISSION_TRIES; attempt += 1) {
    const resource = newPermissionResource(functionId);
    if (await tryCreatePermission(ctx, functionId, resource)) return resource;
  }
  throw new CliActionableError("Every permission name tried is taken.", "FN_PERMISSION_MISSING", "Run the command again.");
}

const mentionsTaken = (value: unknown) => JSON.stringify(value ?? null).includes("Resource_Already_Exists");

/** True when IAM created the permission; false when the name is taken (try another suffix). */
async function tryCreatePermission(ctx: FnContext, functionId: string, resource: string): Promise<boolean> {
  let answer: unknown;
  try {
    answer = await blocksRequest<unknown>("/iam/v4/iam/permissions/create", {
      impersonatedProjectAuth: true,
      ...requestContext(ctx.flags),
      projectTenantId: ctx.projectKey,
      acceptFailureEnvelope: true,
      method: "POST",
      body: {
        name: resource,
        type: 1,
        description: `Call the function "${functionId}"`,
        resource,
        resourceGroup: "fn",
        tags: [],
        dependentPermissions: [],
        isBuiltIn: false,
        permissionSeverity: 0
      }
    });
  } catch (error) {
    if (error instanceof BlocksApiError && mentionsTaken(error.body)) return false;
    if (error instanceof BlocksApiError && (error.status === 401 || error.status === 403)) {
      throw new CliActionableError("IAM refused to create the function's permission: the session needs blocks-iam::iam::mutate-permissions.", "FN_PERMISSION_MISSING",
        "Ask an IAM admin, or create the function with --visibility signed-in (any valid token) or public (anyone with the project key).");
    }
    throw error;
  }
  if (!isRecord(answer) || answer.isSuccess !== false) return true;
  if (mentionsTaken(answer.errors)) return false;
  throw new CliActionableError(`IAM refused the permission ${resource}: ${JSON.stringify(answer.errors ?? null)}`, "FN_PERMISSION_MISSING");
}

/**
 * The function was not written, so the permission made for it must not stay in IAM (an orphan nobody asked for).
 * Best effort: IAM archives it (`DELETE permissions/{id}`, found by its resource); when that fails, the original error
 * stays and a warning names the permission so it can be removed by hand.
 */
async function dropCreatedPermission(ctx: FnContext, resource: string, cause: unknown): Promise<void> {
  const common = { impersonatedProjectAuth: true, ...requestContext(ctx.flags), projectTenantId: ctx.projectKey } as const;
  try {
    const found = await blocksRequest<{ data?: Array<{ itemId?: string; resource?: string }> }>("/iam/v4/iam/permissions", {
      ...common,
      body: { page: 0, pageSize: 5, filter: { search: "", isBuiltIn: "", resources: [resource], isArchived: false }, roles: [] }
    });
    const itemId = found.data?.find((row) => row.resource === resource)?.itemId;
    if (!itemId) throw new Error("IAM does not list it");
    await blocksRequest<unknown>(`/iam/v4/iam/permissions/${encodeURIComponent(itemId)}`, { ...common, method: "DELETE" });
  } catch (error) {
    const why = error instanceof Error ? error.message : String(error);
    const first = cause instanceof Error ? cause.message : String(cause);
    console.error(`Warning: create failed (${first}) and the IAM permission ${resource} could not be removed (${why}). Archive it in the IAM permissions page or with the IAM API.`);
  }
}

function parseRoutes(values: string[]): Array<{ method: string; path: string }> {
  if (values.length > 50) throw new CliActionableError("At most 50 routes.", "FN_BAD_REQUEST");
  return values.map((value) => {
    const [method, path, ...rest] = value.trim().split(/\s+/);
    const verb = method?.toUpperCase() ?? "";
    if (rest.length || !path || !(ROUTE_METHODS as readonly string[]).includes(verb) || !path.startsWith("/") || path.length > 256) {
      throw new CliActionableError(`--route must be "METHOD /path" with METHOD one of ${ROUTE_METHODS.join(", ")} (got '${value}').`, "FN_BAD_REQUEST");
    }
    return { method: verb, path };
  });
}

function parseTriggers(raw: string[] | undefined): string[] | undefined {
  return raw?.map((value) => pickOne(value, TRIGGERS, "triggers"));
}

/** A positive whole number, or `default` (= remove the setting, the platform default applies). */
function limitValue(flags: Record<string, string | boolean>, name: string): number | null | undefined {
  const raw = stringFlag(flags, name);
  if (!raw) return undefined;
  if (raw === "default") return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1) throw new CliActionableError(`--${name} must be a positive whole number or 'default'.`, "FN_BAD_REQUEST");
  return value;
}

function applyLimit(settings: Record<string, unknown>, key: string, value: number | null | undefined): void {
  if (value === null) delete settings[key];
  else if (value !== undefined) settings[key] = value;
}

function functionFiles(files: Array<{ path: string; status: string }>, id: string): string[] {
  return files.filter((file) => file.status !== "deleted" && functionIdOfPath(file.path) === id).map((file) => file.path);
}

/** `--visibility` value to the stored one: restricted is the console's name for private. */
function visibilityOf(value: string): string {
  const picked = pickOne(value, ["public", "signed-in", "restricted", "private"], "visibility");
  return picked === "restricted" ? "private" : picked;
}

/** Name, visibility, triggers, routes and access resource flags of `set`. */
function applyAccessFlags(argv: string[], flags: Record<string, string | boolean>, next: Record<string, unknown>): void {
  const name = stringFlag(flags, "name");
  if (name) next.name = name;
  const visibility = stringFlag(flags, "visibility");
  if (visibility) next.visibility = visibilityOf(visibility);
  const triggers = parseTriggers(listFlag(flags, "triggers"));
  if (triggers) next.triggers = triggers;
  const routes = collectRepeated(argv, "route");
  if (routes.length) next.routes = parseRoutes(routes);
  if (booleanFlag(flags, "clear-routes")) delete next.routes;
  const resource = stringFlag(flags, "access-resource");
  if (!resource) return;
  if (resource !== resource.toLowerCase() || resource.length > 256) throw new CliActionableError("--access-resource is lower case, at most 256 characters.", "FN_BAD_REQUEST");
  next.access = { resource };
}

/** Tags, actions, middleware, limits and token flags of `set`. */
function applyBehaviourFlags(flags: Record<string, string | boolean>, next: Record<string, unknown>): void {
  const tags = listFlag(flags, "tags");
  if (tags) next.tags = tags;
  const actions = listFlag(flags, "actions");
  if (actions) next.actions = actions;
  const skip = listFlag(flags, "skip-middleware");
  if (skip) next.skipMiddleware = skip;
  applyLimit(next, "rateLimitPerMinute", limitValue(flags, "rate-limit"));
  applyLimit(next, "bodyLimitBytes", limitValue(flags, "body-limit"));
  const invalidToken = stringFlag(flags, "invalid-token");
  if (invalidToken) next.invalidToken = pickOne(invalidToken, ["refuse", "anonymous"], "invalid-token");
  const impersonated = optionalBooleanFlag(flags, "allow-impersonated-token");
  if (impersonated !== undefined) next.allowImpersonatedToken = impersonated;
}

/** New function: `functions/[folder/]<id>.ts` plus `.blocks/functions/<id>.json`, Restricted (stored as private, with its IAM permission) unless --visibility public or signed-in. */
/** The checked flags of `create`: id, visibility, folder, name and routes. */
function createInput(argv: string[], args: string[], flags: Record<string, string | boolean>) {
  const usage = "blocks logic function create <id> [--name <n>] [--visibility restricted|signed-in|public] [--folder <a/b>] [--route \"GET /path\"]... [--yes]";
  const id = requireFunctionId(args[0], usage);
  const visibility = visibilityOf(stringFlag(flags, "visibility") || "private");
  const folder = trimSlashes(stringFlag(flags, "folder"));
  if (folder && !validFolder(folder)) throw new CliActionableError("--folder is at most 3 folder names (letters, digits, '_', '-', '.').", "FN_BAD_REQUEST");
  const name = stringFlag(flags, "name") || undefined;
  if (name && name.length > 128) throw new CliActionableError("--name is at most 128 characters.", "FN_BAD_REQUEST");
  return { id, visibility, folder, name, routes: parseRoutes(collectRepeated(argv, "route")) };
}

export async function logicFunctionCreate(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const { id, visibility, folder, name, routes } = createInput(argv, args, flags);
  const ctx = await context(flags);

  const copy = await getWorkingCopy(ctx);
  const existing = functionFiles(copy.files, id);
  if (existing.length || copy.files.some((file) => file.path === settingsPath(id) && file.status !== "deleted")) {
    throw new CliActionableError(`A function '${id}' already exists (${existing.join(", ") || settingsPath(id)}). Function ids are file names and unique in the project.`, "FN_CONFLICT");
  }
  const codePath = folder ? `functions/${folder}/${id}.ts` : `functions/${id}.ts`;
  const settings: Record<string, unknown> = { ...(name ? { name } : {}), visibility, triggers: ["http"], ...(routes.length ? { routes } : {}) };

  const isPrivate = visibility === "private";
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, files: [codePath, settingsPath(id)], settings, permission: isPrivate ? "fn::<id>::<8 random> (created in IAM, no roles)" : null }, flags);
    return;
  }
  const withPermission = isPrivate ? " and its IAM permission" : "";
  await confirmMutation(flags, `Create function '${id}' (${visibility}) in the functions draft${withPermission}.`);
  if (isPrivate) settings.access = { resource: await createFunctionPermission(ctx, id) };

  const ops: ChangeOp[] = [
    { op: "put", path: codePath, content: starterSource(id) },
    { op: "put", path: settingsPath(id), content: `${JSON.stringify(settings, null, 2)}\n` }
  ];
  let result: Awaited<ReturnType<typeof applyChanges>>;
  try {
    result = await applyChanges(ctx, copy.version, ops);
  } catch (error) {
    if (isPrivate) await dropCreatedPermission(ctx, (settings.access as { resource: string }).resource, error);
    throw error;
  }
  writeOutput({
    functionId: id,
    files: [codePath, settingsPath(id)],
    settings,
    version: result.version,
    findings: result.findings,
    next: isPrivate
      ? `Give a role the permission (blocks logic function access grant ${id} --role <slug>), then commit and deploy (blocks logic function deploy --yes).`
      : "Commit and deploy: blocks logic function deploy --yes"
  }, flags);
}

/** Removes the function's code and settings from the draft. It stays live until the next deploy. */
export async function logicFunctionDelete(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = requireFunctionId(args[0], "blocks logic function delete <id> [--yes]");
  const ctx = await context(flags);
  const copy = await getWorkingCopy(ctx);
  const paths = functionFiles(copy.files, id);
  if (copy.files.some((file) => file.path === settingsPath(id) && file.status !== "deleted")) paths.push(settingsPath(id));
  if (paths.length === 0) throw new CliActionableError(`No function '${id}' in your draft.`, "FN_NOT_FOUND", "List the files with: blocks logic function files");

  const plan = { functionId: id, delete: paths, note: "The function stays live until the next deploy. A deploy is refused while a published workflow step calls it (FN_DEPLOY_FUNCTION_IN_USE). Its IAM permission is kept." };
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, ...plan }, flags);
    return;
  }
  await confirmMutation(flags, `Delete function '${id}' (${paths.join(", ")}) from the functions draft.`);
  const result = await applyChanges(ctx, copy.version, paths.map((path) => ({ op: "delete", path })));
  writeOutput({ ...plan, version: result.version }, flags);
}

/** The function's settings file (`.blocks/functions/<id>.json`) as stored in the draft. */
export async function logicFunctionSettings(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = requireFunctionId(args[0], "blocks logic function settings <id> [--json]");
  const ctx = await context(flags);
  const file = await getWorkspaceFile(ctx, settingsPath(id));
  writeOutput(JSON.parse(file.content) as unknown, flags);
}

/**
 * Read-merge-write of `.blocks/functions/<id>.json`: only the flags given change. --visibility private on a function
 * without a permission creates one in IAM (as the console does); when the draft write then fails, that permission is
 * removed again. --visibility public or signed-in keeps the resource (no check).
 */
export async function logicFunctionSet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = requireFunctionId(args[0], "blocks logic function set <id> [--name <n>] [--visibility restricted|signed-in|public] [--triggers http,action] [--route \"GET /p\"]... [--yes]");
  const ctx = await context(flags);
  const copy = await getWorkingCopy(ctx);
  const current = JSON.parse((await getWorkspaceFile(ctx, settingsPath(id))).content) as Record<string, unknown>;
  const next: Record<string, unknown> = { ...current };

  applyAccessFlags(argv, flags, next);
  applyBehaviourFlags(flags, next);
  if (next.invalidToken === "anonymous" && next.visibility !== "public") {
    throw new CliActionableError("--invalid-token anonymous needs visibility public.", "FN_BAD_REQUEST");
  }

  const needsPermission = next.visibility === "private" && !(isRecord(next.access) && typeof next.access.resource === "string");
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, path: settingsPath(id), before: current, after: next, createsPermission: needsPermission }, flags);
    return;
  }
  await confirmMutation(flags, `Change the settings of function '${id}' in the functions draft.`);
  const created = needsPermission ? await createFunctionPermission(ctx, id) : undefined;
  if (created) next.access = { resource: created };
  let result: Awaited<ReturnType<typeof applyChanges>>;
  try {
    result = await applyChanges(ctx, copy.version, [{ op: "put", path: settingsPath(id), content: `${JSON.stringify(next, null, 2)}\n` }]);
  } catch (error) {
    if (created) await dropCreatedPermission(ctx, created, error);
    throw error;
  }
  writeOutput({ functionId: id, settings: next, version: result.version, findings: result.findings }, flags);
}

/**
 * The functions of the live commit (visibility, triggers, routes, access, whether a workflow step can call them),
 * or with --draft the function ids in your draft.
 */
export async function logicFunctionList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  if (booleanFlag(flags, "draft")) {
    const copy = await getWorkingCopy(ctx);
    const functions = copy.files
      .filter((file) => file.status !== "deleted")
      .map((file) => ({ id: functionIdOfPath(file.path), path: file.path, status: file.status }))
      .filter((entry) => entry.id);
    writeOutput({ draftVersion: copy.version, functions }, flags);
    return;
  }
  writeOutput(await liveFunctions(ctx), flags);
}

// ------------------------------------------------------------------ access --

function organizationOf(flags: Record<string, string | boolean>): string | undefined {
  return stringFlag(flags, "organization-id") || undefined;
}

/** Who can call a Private function: its IAM permission, whether IAM has it, and the roles that hold it. */
export async function logicFunctionAccessShow(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = requireFunctionId(args[0], "blocks logic function access show <id> [--organization-id <id>]");
  const ctx = await context(flags);
  writeOutput(await accessPanel(ctx, id, "panel", { organizationId: organizationOf(flags) }), flags);
}

/** Roles of the organization and whether each holds the function's permission. */
export async function logicFunctionAccessRoles(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = requireFunctionId(args[0], "blocks logic function access roles <id> [--search <s>] [--page <n>] [--page-size <n>]");
  const ctx = await context(flags);
  writeOutput(await accessPanel(ctx, id, "roles", {
    organizationId: organizationOf(flags),
    search: stringFlag(flags, "search") || undefined,
    page: boundedInteger(flags, "page", 0, 0, 10000),
    pageSize: boundedInteger(flags, "page-size", 20, 1, 50)
  }), flags);
}

/** Users that hold the function's permission directly (id, name, email). */
export async function logicFunctionAccessUsers(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = requireFunctionId(args[0], "blocks logic function access users <id> [--search <s>] [--page <n>] [--page-size <n>]");
  const ctx = await context(flags);
  writeOutput(await accessPanel(ctx, id, "users", {
    organizationId: organizationOf(flags),
    search: stringFlag(flags, "search") || undefined,
    page: boundedInteger(flags, "page", 0, 0, 10000),
    pageSize: boundedInteger(flags, "page-size", 20, 1, 50)
  }), flags);
}

async function changeRoleAccess(argv: string[], add: boolean): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const verb = add ? "grant" : "revoke";
  const id = requireFunctionId(args[0], `blocks logic function access ${verb} <id> --role <slug> [--organization-id <id>] [--yes]`);
  const role = requireArg(stringFlag(flags, "role") || undefined, "--role", `blocks logic function access ${verb} <id> --role <slug>`);
  const organizationId = organizationOf(flags);
  const ctx = await context(flags);
  const panel = await accessPanel(ctx, id, "panel", { organizationId });
  const permissionId = typeof panel.permissionId === "string" ? panel.permissionId : "";
  if (!panel.registered || !permissionId || panel.archived) {
    const named = typeof panel.resource === "string" ? ` (${panel.resource})` : "";
    throw new CliActionableError(`Function '${id}' has no active IAM permission${named}.`, "FN_PERMISSION_MISSING",
      `Make it Restricted (blocks logic function set ${id} --visibility restricted --yes), which creates the permission, then try again.`);
  }
  const body = { slug: role, organizationId, [add ? "addPermissions" : "removePermissions"]: [permissionId] };
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/iam/v4/iam/roles/assign-permissions", resource: panel.resource, request: body }, flags);
    return;
  }
  const change = add ? `Give role '${role}' the right to call` : `Take role '${role}' away from`;
  await confirmMutation(flags, `${change} function '${id}' (${String(panel.resource)}).`);
  await fnCall(`Role '${role}'`, () => blocksRequest<unknown>("/iam/v4/iam/roles/assign-permissions", {
    impersonatedProjectAuth: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method: "POST",
    body
  }));
  writeOutput({ functionId: id, resource: panel.resource, role, organizationId: organizationId ?? null, granted: add, note: "Callers need a new token (sign in again) before the change applies to them." }, flags);
}

export async function logicFunctionAccessGrant(argv: string[]): Promise<void> {
  await changeRoleAccess(argv, true);
}

export async function logicFunctionAccessRevoke(argv: string[]): Promise<void> {
  await changeRoleAccess(argv, false);
}
