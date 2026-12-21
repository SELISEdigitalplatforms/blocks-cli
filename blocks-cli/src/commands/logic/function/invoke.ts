import { mkdir, readFile, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";
import { booleanFlag, optionalIntegerFlag, stringFlag } from "../../../lib/args.js";
import { blocksRawRequest, functionsBaseUrl, type BlocksRawAnswer } from "../../../lib/api.js";
import { readConfig, resolveAccountProfile } from "../../../lib/config.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { isRecord } from "../../../lib/data-response.js";
import { CliActionableError } from "../../../lib/errors.js";
import {
  collectRepeated,
  FN_API,
  type FnContext,
  fnCall,
  pairs,
  pickOne,
  playgroundAction,
  playgroundSchedule,
  requireArg,
  requireFunctionId,
  serviceRead,
  trimSlashes
} from "../../../lib/function-app.js";
import { writeOutput } from "../../../lib/output.js";
import { requestContext } from "../../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"] as const;
/** Headers a caller may not set: the platform sets or refuses them (key, token, cookies, platform and proxy headers). */
const BLOCKED_HEADER = /^(authorization|cookie|x-blocks-key|host|content-length|transfer-encoding|connection|x-fn-.*|proxy-.*|x-forwarded-.*)$/i;
/** Answer headers worth showing; others (set-cookie above all) are left out. */
const SHOWN_HEADERS = ["content-type", "content-length", "cache-control", "etag", "last-modified", "location", "retry-after", "x-request-id"];

async function context(flags: Record<string, string | boolean>): Promise<FnContext> {
  return { projectKey: await selectedProject(flags), flags };
}

/** `/api/fn/<id or route path>[/<path>]`, each segment encoded, the slashes kept. */
export function functionRoute(target: string, path?: string): string {
  const root = trimSlashes(target);
  if (!root) throw new CliActionableError("A function id or route path is required.", "missing_argument");
  const sub = trimSlashes(path ?? "");
  const joined = sub ? `${root}/${sub}` : root;
  const segments = joined.split("/");
  if (segments.some((segment) => segment === "." || segment === "..")) throw new CliActionableError("'.' and '..' are not allowed in a function path.", "FN_BAD_REQUEST");
  return `${FN_API}/${segments.map(encodeURIComponent).join("/")}`;
}

async function readBody(flags: Record<string, string | boolean>): Promise<unknown> {
  const inline = stringFlag(flags, "data");
  const file = stringFlag(flags, "data-file");
  if (inline && file) throw new CliActionableError("Pass --data or --data-file, not both.", "FN_BAD_REQUEST");
  const text = inline || (file ? await readFile(file, "utf8") : "");
  if (!text) return undefined;
  try {
    return JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text) as unknown;
  } catch {
    throw new CliActionableError("--data / --data-file must be JSON.", "FN_BAD_REQUEST", "Send JSON, for example --data '{\"id\":42}'.");
  }
}

/** Printed (stderr) whenever `invoke` sends the operator's own token. */
export const IMPERSONATED_TOKEN_WARNING =
  "Warning: --as-impersonated sends your impersonated project token. The function runs as you, and a function with allowImpersonatedToken: true receives this token and can call Blocks as you until it expires. Use it only for functions you trust.";

/** 401 codes of the platform when a Restricted or Signed-in function got no token. */
const NO_TOKEN_CODES = new Set(["FN_NO_TOKEN", "FN_BAD_TOKEN"]);

/** How `invoke` authenticates: no token by default; the operator's impersonated token only on --as-impersonated. */
function invokeAuth(flags: Record<string, string | boolean>): "anonymous" | "project" {
  const impersonated = booleanFlag(flags, "as-impersonated");
  if (impersonated && booleanFlag(flags, "anonymous")) {
    throw new CliActionableError("Pass --as-impersonated or --anonymous, not both.", "FN_BAD_REQUEST");
  }
  if (!impersonated) return "anonymous";
  // With --json the warning rides in the output (`warning`), so stderr stays one JSON error.
  if (!flags.json) process.stderr.write(`${IMPERSONATED_TOKEN_WARNING}\n`);
  return "project";
}

/**
 * Calls a deployed function through the platform route (`/api/fn/...`) with `x-blocks-key` = the selected project.
 * By default it sends no token (as a Public caller), so a function never receives the operator's token by accident;
 * --as-impersonated sends the impersonated project token (with a warning). Prints the function's own status, safe
 * headers and body; a non-2xx answer exits non-zero with its `FN_*` code.
 */
export async function logicFunctionInvoke(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const target = requireArg(args[0], "function id or route path", "blocks logic function invoke <id|route/path> [--method POST] [--data '<json>'] [--query k=v]... [--header k=v]... [--as-impersonated]");
  const method = pickOne(stringFlag(flags, "method") || "POST", METHODS, "method");
  const body = await readBody(flags);
  if (body !== undefined && (method === "GET" || method === "HEAD")) throw new CliActionableError(`A ${method} call sends no body.`, "FN_BAD_REQUEST");
  const headers = callerHeaders(argv);
  const query = pairs(collectRepeated(argv, "query"), "query");
  const auth = invokeAuth(flags);
  const route = functionRoute(target, stringFlag(flags, "path") || undefined);
  const ctx = await context(flags);

  const answer = await fnCall(`Function '${target}'`, () => blocksRawRequest(route, {
    functionAuth: auth,
    runsUserFunction: true,
    ...requestContext(ctx.flags),
    projectTenantId: ctx.projectKey,
    method,
    headers,
    query,
    ...(body === undefined ? {} : { body })
  }));

  const result: AnswerView = { ...answerView(answer), ...(auth === "project" ? { warning: IMPERSONATED_TOKEN_WARNING } : {}) };
  if (answer.status >= 200 && answer.status < 300) {
    writeOutput(result, flags);
    return;
  }
  throw invokeFailure(target, answer.statusText, result, auth);
}

function callerHeaders(argv: string[]): Record<string, string> {
  const headers = pairs(collectRepeated(argv, "header"), "header");
  for (const name of Object.keys(headers)) {
    if (BLOCKED_HEADER.test(name)) throw new CliActionableError(`Header '${name}' is set by the platform and cannot be sent.`, "FN_BAD_REQUEST");
  }
  return headers;
}

type AnswerView = { status: number; requestId?: string; headers: Record<string, string>; body: unknown; warning?: string };

/** The answer as printed: status, request id, the safe headers only, and the body (JSON when it parses). */
function answerView(answer: BlocksRawAnswer): AnswerView {
  let body: unknown = null;
  if (answer.text) {
    try {
      body = JSON.parse(answer.text) as unknown;
    } catch {
      body = answer.text;
    }
  }
  const headers: Record<string, string> = {};
  for (const name of SHOWN_HEADERS) {
    const value = answer.headers.get(name);
    if (value) headers[name] = value;
  }
  const fromBody = isRecord(body) && typeof body.requestId === "string" ? body.requestId : undefined;
  const requestId = answer.headers.get("x-request-id") ?? fromBody;
  return { status: answer.status, ...(requestId ? { requestId } : {}), headers, body };
}

function bodyText(body: unknown, name: string): string | undefined {
  if (!isRecord(body)) return undefined;
  const value = body[name];
  return typeof value === "string" && value ? value : undefined;
}

function invokeFailure(target: string, statusText: string, result: AnswerView, auth: "anonymous" | "project"): CliActionableError {
  const code = bodyText(result.body, "code") ?? `HTTP_${result.status}`;
  const message = bodyText(result.body, "message") ?? `${result.status} ${statusText}`;
  const noToken = auth === "anonymous" && result.status === 401 && NO_TOKEN_CODES.has(code)
    ? "invoke sent no token. For a Restricted or Signed-in function, run it again with --as-impersonated (it sends your impersonated project token: read the warning in `blocks logic function invoke --help`)."
    : undefined;
  const hints = [bodyText(result.body, "fix"), noToken, result.requestId ? `See the run: blocks logic function runs get ${result.requestId}` : undefined].filter(Boolean);
  return new CliActionableError(`Function '${target}' answered ${result.status}: ${message}`, code, hints.length ? hints.join(" ") : undefined, result);
}

/** The public address of a function (or a route path) and the header callers send. */
export async function logicFunctionUrl(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const target = requireArg(args[0], "function id or route path", "blocks logic function url <id|route/path> [--path <sub/path>]");
  const projectKey = await selectedProject(flags);
  const { consoleUrl } = await resolveAccountProfile(await readConfig(), requestContext(flags).accountName);
  const base = trimSlashes(functionsBaseUrl(consoleUrl, requestContext(flags).apiUrl));
  writeOutput({
    url: `${base}${functionRoute(target, stringFlag(flags, "path") || undefined)}`,
    headers: { "x-blocks-key": projectKey, Authorization: "Bearer <the caller's Blocks token> (Restricted and Signed-in functions)" },
    note: "A Restricted function needs a signed-in caller whose role holds its permission; a Signed-in one needs any valid token; a Public one takes the project key alone."
  }, flags);
}

/** Sends a test Action to a function's inbox, as a real Blocks Action would arrive (Playground). */
export async function logicFunctionSendAction(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const functionId = requireFunctionId(args[0], "blocks logic function send-action <id> --action <name> [--payload '<json>'] [--yes]");
  const action = requireArg(stringFlag(flags, "action") || undefined, "--action", "blocks logic function send-action <id> --action <name>");
  const payloadText = stringFlag(flags, "payload") || undefined;
  if (payloadText) {
    try {
      JSON.parse(payloadText);
    } catch {
      throw new CliActionableError("--payload must be JSON.", "FN_BAD_REQUEST");
    }
  }
  const ctx = await context(flags);
  const body = { functionId, action, ...(payloadText ? { payload: payloadText } : {}) };
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, request: body }, flags);
    return;
  }
  await confirmMutation(flags, `Send Action '${action}' to function '${functionId}' (it runs for real).`);
  const sent = await playgroundAction(ctx, body);
  writeOutput({ ...sent, next: `blocks logic function runs get ${sent.requestId}` }, flags);
}

/** Runs one of a function's schedules now (Playground). */
export async function logicFunctionRunSchedule(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const functionId = requireFunctionId(args[0], "blocks logic function run-schedule <id> [--index <n>] [--yes]");
  const index = optionalIntegerFlag(flags, "index");
  const ctx = await context(flags);
  const body = { functionId, ...(index === undefined ? {} : { index }) };
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, request: body }, flags);
    return;
  }
  await confirmMutation(flags, `Run a schedule of function '${functionId}' now (it runs for real).`);
  const sent = await playgroundSchedule(ctx, body);
  writeOutput({ ...sent, next: `blocks logic function runs get ${sent.requestId}` }, flags);
}

/**
 * Writes the SDK declaration files the build checks with (`functions.d.ts`, `globals.d.ts`: FnHandler, ctx.*) from
 * the Function service, so an editor type-checks local code. Served by the platform, never copied into this CLI.
 */
export async function logicFunctionTypes(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const out = resolve(stringFlag(flags, "out") || join(stringFlag(flags, "dir") || "functions-app", ".blocks-types"));
  const ctx = await context(flags);
  const answer = await serviceRead<{ version?: string; files?: Record<string, string> }>(ctx, "sdk-types");
  const files = Object.entries(answer.files ?? {});
  if (files.length === 0) throw new CliActionableError("The Function service sent no SDK types.", "FN_INTERNAL");
  await mkdir(out, { recursive: true });
  const written: string[] = [];
  for (const [name, content] of files) {
    const safe = basename(name);
    if (!safe.endsWith(".d.ts") || !/^[\w.-]+$/.test(safe)) continue;
    await writeFile(join(out, safe), content);
    written.push(join(out, safe));
  }
  writeOutput({ version: answer.version, written, note: "Add this folder to your tsconfig \"include\" (or typeRoots). It is never pushed." }, flags);
}

/** The rule values the build and runtime use (name patterns, limits, triggers), as served by the Function service. */
export async function logicFunctionRules(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const ctx = await context(flags);
  writeOutput(await serviceRead(ctx, "rules"), flags);
}

