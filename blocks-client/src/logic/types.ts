export type BlocksHttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

export type BlocksQueryValue = boolean | number | string | ReadonlyArray<boolean | number | string>;

/** One call to a function's public route. */
export type BlocksFunctionInvokeOptions = {
  /**
   * Request body. A plain value is sent as JSON; a `Blob`, `FormData`, `URLSearchParams`,
   * `ArrayBuffer` or stream is sent as is. The handler reads it with `ctx.request.json()` / `text()`.
   */
  body?: unknown;
  /**
   * Extra request headers. The handler only sees what the platform passes on (`ctx.request.headers`
   * has no key, authorization, proxy or trace headers) -- send app data in the body or query.
   */
  headers?: HeadersInit;
  /** Defaults to POST. A function with declared routes answers 404 `FN_ROUTE_NOT_FOUND` for a verb it does not list. */
  method?: BlocksHttpMethod;
  /** Sub-path after the function id (`orders/42`); the handler sees it in `ctx.request.path`. */
  path?: string;
  query?: Record<string, BlocksQueryValue | undefined>;
  /**
   * Send the signed-in user's token (default true). A private function needs it; pass
   * `false` for a public function called from a page with no session.
   */
  auth?: boolean;
  signal?: AbortSignal;
};

/** A function's answer: the handler's own status, headers and body (parsed JSON when it parses, else text). */
export type BlocksFunctionAnswer<T = unknown> = {
  status: number;
  headers: Headers;
  body: T;
  /** From the `x-request-id` answer header, when the platform set it. */
  requestId?: string;
};

/**
 * Codes the platform answers a function call with (blocks-functions `FnErrorCode`, plus the gateway's
 * `FN_WAKING` / `FN_TENANT_PAUSED`). A function may also use its own codes with `ctx.throwError`, so any
 * other string is possible too.
 * - Caller: `FN_NO_KEY`, `FN_NO_TOKEN`, `FN_BAD_TOKEN`, `FN_USER_CONTEXT_EXPIRED`, `FN_ACCESS_CHANGED` (sign in
 *   again), `FN_WRONG_TENANT`, `FN_FORBIDDEN` (role lacks the function's permission), `FN_ORIGIN_NOT_ALLOWED`.
 * - Request: `FN_NOT_FOUND`, `FN_ROUTE_NOT_FOUND`, `FN_INVALID_INPUT`, `FN_BODY_TOO_LARGE`.
 * - State: `FN_RATE_LIMIT`, `FN_FUNCTION_PAUSED`, `FN_TENANT_PAUSED`, `FN_TENANT_DISABLED`, `FN_TENANT_NOT_FOUND` (nothing deployed yet), `FN_PROJECT_NOT_READY`, `FN_WEBSOCKETS_OFF`,
 *   `FN_WAKING` (starting after sleep: retry), `FN_TIMEOUT` (over 120 s: use `ctx.queue.add` for long work).
 * - Inside the function: `FN_ERROR` and the `FN_DB_*`, `FN_CACHE_*`, `FN_FETCH_*`, `FN_SECRET_*`, `FN_SEND_*`,
 *   `FN_NOTIFY_*`, `FN_RESOURCE_*`, `FN_MIDDLEWARE_TIMEOUT` families.
 */
export type BlocksFunctionErrorCode =
  | "FN_NO_KEY" | "FN_NO_TOKEN" | "FN_USER_CONTEXT_EXPIRED" | "FN_BAD_TOKEN" | "FN_ACCESS_CHANGED" | "FN_WRONG_TENANT"
  | "FN_FORBIDDEN" | "FN_ORIGIN_NOT_ALLOWED" | "FN_NOT_FOUND" | "FN_ROUTE_NOT_FOUND" | "FN_INVALID_INPUT"
  | "FN_BODY_TOO_LARGE" | "FN_RATE_LIMIT" | "FN_TENANT_DISABLED" | "FN_TENANT_PAUSED" | "FN_FUNCTION_PAUSED"
  | "FN_WEBSOCKETS_OFF" | "FN_TENANT_NOT_FOUND" | "FN_PROJECT_NOT_READY" | "FN_WAKING" | "FN_MIDDLEWARE_TIMEOUT" | "FN_TIMEOUT" | "FN_ACCESS_UNAVAILABLE" | "FN_ERROR"
  | (string & {});

/**
 * The platform's error body `{ code, message, fix, requestId }` (codes are `FN_*`, see `BlocksFunctionErrorCode`).
 * A function may use its own codes with `ctx.throwError`.
 */
export type BlocksFunctionErrorBody = {
  code: BlocksFunctionErrorCode;
  message: string;
  /** What the caller can do about it. */
  fix: string;
  requestId: string;
};

/** One call through a proxy's gateway route. */
export type BlocksProxyRequestOptions = {
  /** JSON-serialized unless it is already a `BodyInit`. */
  body?: unknown;
  headers?: HeadersInit;
  /** Defaults to GET. Must be one of the proxy's methods and match a declared route. */
  method?: BlocksHttpMethod;
  /** Route after the slug (`charges/ch_1`), matched against the proxy's declared routes. */
  path?: string;
  query?: Record<string, BlocksQueryValue | undefined>;
  /** Send the signed-in user's token (default true). Pass `false` for a Public proxy. */
  auth?: boolean;
  signal?: AbortSignal;
};
