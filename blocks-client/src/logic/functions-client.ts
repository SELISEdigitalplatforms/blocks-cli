import { BlocksApiError } from "../http/errors.js";
import { BlocksHttpClient, parseBody } from "../http/http-client.js";
import { BlocksFunctionAnswer, BlocksFunctionErrorBody, BlocksFunctionErrorCode, BlocksFunctionInvokeOptions } from "./types.js";
import { trimSlashes } from "./route.js";

/** The public function route: `/api/fn/{functionId}[/...]` or a declared custom route path. */
const FUNCTION_API = "/api/fn";

/**
 * A function call that the platform or the function answered with an error:
 * the body is `{ code, message, fix, requestId }`. `code` is an `FN_*` platform code or
 * one the function chose with `ctx.throwError`; `fix` says what the caller can do.
 * It is a `BlocksApiError`, so `status` and `body` work as for every other Blocks call.
 */
export class BlocksFunctionError extends BlocksApiError {
  readonly code: BlocksFunctionErrorCode;
  readonly fix: string;
  readonly requestId: string;
  /** Seconds the platform asked to wait (`Retry-After`, on 429/503), when it said. */
  readonly retryAfterSeconds?: number;
  /**
   * True when the same call may work later without a change: 429 (rate limit), 502/503 (starting after sleep,
   * busy, unavailable) and 504 (`FN_TIMEOUT`). False for a 503 that needs someone to act first (`FN_TENANT_PAUSED`,
   * `FN_FUNCTION_PAUSED`, `FN_PROJECT_NOT_READY`): waiting does not help. A function that is not idempotent should not be called again blindly.
   */
  readonly retryable: boolean;

  constructor(status: number, statusText: string, body: BlocksFunctionErrorBody, retryAfterSeconds?: number) {
    super(status, statusText, body);
    this.name = "BlocksFunctionError";
    this.code = body.code;
    this.fix = body.fix;
    this.requestId = body.requestId;
    if (retryAfterSeconds !== undefined) this.retryAfterSeconds = retryAfterSeconds;
    this.retryable = RETRYABLE_STATUS.has(status) && !NEEDS_ACTION_CODES.has(body.code);
  }
}

const RETRYABLE_STATUS = new Set([429, 502, 503, 504]);
/** 503 answers that stay until someone resumes or sets up the project or function. */
const NEEDS_ACTION_CODES = new Set<string>(["FN_TENANT_PAUSED", "FN_FUNCTION_PAUSED", "FN_PROJECT_NOT_READY"]);

/** `Retry-After` as seconds (a number of seconds or an HTTP date); undefined when absent or unreadable. */
function retryAfterOf(headers: Headers): number | undefined {
  const raw = headers.get("retry-after")?.trim();
  if (!raw) return undefined;
  // delta-seconds is digits only; anything else must be an HTTP date (it has a day or month name).
  if (/^\d+$/.test(raw)) return Number(raw);
  const at = /[a-z]/i.test(raw) ? Date.parse(raw) : Number.NaN;
  return Number.isNaN(at) ? undefined : Math.max(0, Math.ceil((at - Date.now()) / 1000));
}

/**
 * Calling deployed Blocks functions from app code. Writing, deploying and watching functions
 * is CLI work (`blocks logic function pull|push|deploy|runs|events ...`), not exposed here.
 */
export class BlocksFunctionsClient {
  constructor(
    private readonly http: BlocksHttpClient,
    private readonly apiUrl: string
  ) {}

  /**
   * What: the absolute public URL of a function (optionally with a sub-path).
   * Why: third parties (webhooks, other backends) call the function directly and need its address.
   * How: `target` is a function id, or a custom route path the function declares (`orders/42`).
   * Callers send this project's `x-blocks-key`, plus a Blocks bearer token unless the function is public.
   */
  url(target: string, path?: string): string {
    return `${this.apiUrl}${routeOf(target, path)}`;
  }

  /**
   * What: calls a function and returns its answer (status, headers, body).
   * Why: functions answer synchronously, and some callers need the status or a header, not just the value.
   * How: `target` is a function id or a declared custom route path. A non-2xx answer with the platform's
   * error body `{ code, message, fix, requestId }` throws `BlocksFunctionError`; any other non-2xx
   * (a status the function chose itself, a gateway page) throws `BlocksApiError`.
   */
  async invoke<T = unknown>(target: string, options: BlocksFunctionInvokeOptions = {}): Promise<BlocksFunctionAnswer<T>> {
    const response = await this.invokeRaw(target, options);
    const body = await parseBody(response);
    if (!response.ok) throw errorOf(response, body);
    const requestId = response.headers.get("x-request-id") ?? undefined;
    return { status: response.status, headers: response.headers, body: body as T, ...(requestId ? { requestId } : {}) };
  }

  /**
   * What: calls a function and returns the unread `Response`.
   * Why: a streaming function (an `async function*` handler) sends its pieces as they come; reading
   * them needs the body stream, which `invoke` buffers.
   * How: same request as `invoke`. Pass `headers: { Accept: "text/event-stream" }` for Server-Sent
   * Events; otherwise the pieces arrive as chunked text. Never throws on a non-2xx status -- check `response.ok`.
   */
  invokeRaw(target: string, options: BlocksFunctionInvokeOptions = {}): Promise<Response> {
    const headers = new Headers(options.headers);
    if (!headers.has("Accept")) headers.set("Accept", "application/json");

    return this.http.send(routeOf(target, options.path), {
      auth: options.auth,
      body: options.body,
      headers,
      method: options.method ?? "POST",
      query: options.query,
      signal: options.signal
    });
  }

  /**
   * What: calls a function and returns its value.
   * Why: most callers want the handler's return value, not the transport details.
   * How: the answer's body, parsed. Errors throw as in `invoke` (`BlocksFunctionError` for the
   * `{ code, message, fix, requestId }` body).
   */
  async call<T = unknown>(target: string, options: BlocksFunctionInvokeOptions = {}): Promise<T> {
    return (await this.invoke<T>(target, options)).body;
  }
}

function errorOf(response: Response, body: unknown): BlocksApiError {
  if (isErrorBody(body)) return new BlocksFunctionError(response.status, response.statusText, body, retryAfterOf(response.headers));
  return new BlocksApiError(response.status, response.statusText, body);
}

function isErrorBody(body: unknown): body is BlocksFunctionErrorBody {
  if (typeof body !== "object" || body === null) return false;
  const record = body as Record<string, unknown>;
  return typeof record.code === "string" && typeof record.message === "string" && typeof record.requestId === "string"
    && typeof record.fix === "string";
}

/** Each segment is encoded; the slashes of a custom route path stay. */
function routeOf(target: string, path?: string): string {
  const root = trimSlashes(target ?? "");
  if (!root) throw new Error("A function id or route path is required.");
  const suffix = trimSlashes(path ?? "");
  const joined = suffix ? `${root}/${suffix}` : root;
  return `${FUNCTION_API}/${joined.split("/").map(encodeURIComponent).join("/")}`;
}
