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
 * The platform's error body `{ code, message, fix, requestId }` (codes are `FN_*`, e.g. `FN_NO_TOKEN`,
 * `FN_FORBIDDEN`, `FN_RATE_LIMIT`). A function may use its own codes with `ctx.throwError`.
 */
export type BlocksFunctionErrorBody = {
  code: string;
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
