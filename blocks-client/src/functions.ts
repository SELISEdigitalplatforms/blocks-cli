/**
 * Types for Blocks function authors. Import them from `@seliseblocks/client/functions` (types only, no runtime code):
 *
 * Function, middleware, lib and init files are TypeScript (`.ts`) and type checked strictly. Migrated code that is not
 * typed yet may start with `// @ts-nocheck` on its first line (no type errors, still scanned and bundled).
 *
 * ```ts
 * import type { FnHandler } from '@seliseblocks/client/functions';
 * const hello: FnHandler = async (input, ctx) => ({ hello: ctx.user?.sub ?? 'guest' });
 * export default hello;
 * ```
 *
 * Platform resources (every call goes through the platform; functions never hold a login):
 *
 * ```ts
 * const orders = ctx.db.collection('orders');
 * const { insertedId } = await orders.insertOne({ item: 'book', at: new Date() });
 * await ctx.db.transaction(async (tx) => { await tx.collection('stock').updateOne({ item: 'book' }, { $inc: { n: -1 } }); });
 * await ctx.cache.increment('views', 1, 3600);
 * await ctx.queue.add('send-mail', { orderId: insertedId }, { idempotencyKey: `mail-${String(insertedId)}` });
 * await ctx.schedule.runAt(Date.now() + 60_000, 'reminder', { orderId: insertedId });
 * await ctx.channels.publish('orders', { id: insertedId });
 * const me = await ctx.blocks.iam.me(); // a ready @seliseblocks/client, called as the caller
 * ```
 *
 * A `websocket` function gets `{ type: 'open' | 'message' | 'close' }` events and `ctx.websocket`:
 *
 * ```ts
 * const chat: FnHandler<FnWebSocketEvent> = async (event, ctx) => {
 *   if (event.type === 'open') await ctx.websocket!.subscribe(`room.${ctx.request.params.room}`);
 *   if (event.type === 'message') await ctx.channels.publish(`room.${ctx.request.params.room}`, { text: event.data });
 * };
 * ```
 */
import type { BlocksClient } from './client.js';

/** Error codes the platform answers with. Functions may use their own codes with `ctx.throwError`. */
export type FnErrorCode =
  | 'FN_NO_KEY'
  | 'FN_NO_TOKEN'
  | 'FN_BAD_TOKEN'
  | 'FN_WRONG_TENANT'
  | 'FN_FORBIDDEN'
  | 'FN_NOT_FOUND'
  | 'FN_ROUTE_NOT_FOUND'
  | 'FN_INVALID_INPUT'
  | 'FN_BODY_TOO_LARGE'
  | 'FN_RATE_LIMIT'
  | 'FN_TENANT_DISABLED'
  | 'FN_FUNCTION_PAUSED'
  | 'FN_MIDDLEWARE_TIMEOUT'
  | 'FN_TIMEOUT'
  | 'FN_RESOURCE_TIMEOUT'
  | 'FN_RESOURCE_BUSY'
  | 'FN_RESOURCE_ERROR'
  | 'FN_CACHE_INVALID'
  | 'FN_SECRET_NOT_FOUND'
  | 'FN_SECRET_INVALID'
  | 'FN_IPC_TOO_LARGE'
  | 'FN_IPC_UNKNOWN_OP'
  | 'FN_IPC_BAD_MESSAGE'
  | 'FN_DB_INVALID'
  | 'FN_DB_FORBIDDEN'
  | 'FN_DB_UNAVAILABLE'
  | 'FN_DB_TOO_LARGE'
  | 'FN_DB_TX_EXPIRED'
  | 'FN_DB_DUPLICATE_KEY'
  | 'FN_CHANNELS_INVALID'
  | 'FN_QUEUE_INVALID'
  | 'FN_BLOCKS_INVALID'
  | 'FN_BLOCKS_UNAVAILABLE'
  | 'FN_FETCH_INVALID'
  | 'FN_FETCH_BLOCKED'
  | 'FN_FETCH_TOO_LARGE'
  | 'FN_FETCH_FAILED'
  | 'FN_FETCH_LOOP'
  | 'FN_ERROR';

/** Body of every error answer. */
export interface FnErrorBody {
  code: string;
  message: string;
  /** What the caller can do about it. */
  fix: string;
  requestId: string;
}

/**
 * Function setting `access` (private functions only): which signed-in callers may run it. Checked by the platform for
 * `http` and `websocket` (upgrade) before `before` middleware; a caller that fails gets 403 `FN_FORBIDDEN`.
 * Actions, queue and schedule runs have no caller, so the rules do not apply to them. Empty or missing = any
 * signed-in user. Roles are read from the `roles` claim and permissions from the `permissions` claim (a JSON array,
 * or one string split on spaces and commas); values match exactly.
 */
export interface FnAccessRules {
  /** Max 50, each max 128 characters. */
  readonly roles?: readonly string[];
  /** Max 50, each max 128 characters. */
  readonly permissions?: readonly string[];
  /** `any` (default): one of the roles; `all`: every role. */
  readonly roleMatch?: 'any' | 'all';
  /** `any` (default): one of the permissions; `all`: every permission. */
  readonly permissionMatch?: 'any' | 'all';
  /** When both lists are set: `or` (default) = either rule passes; `and` = both must pass. */
  readonly combine?: 'or' | 'and';
}

/** Verified claims of the caller's token. Access rules (`FnAccessRules`) were already checked when the run started. */
export type FnUser = Readonly<Record<string, unknown>> & { readonly sub?: string };

/** The incoming HTTP request, without platform headers (key, authorization, proxy and trace headers). */
export interface FnRequest {
  readonly method: string;
  /** Path after `/api/fn/{functionId}`, or the full declared route path. */
  readonly path: string;
  readonly params: Readonly<Record<string, string>>;
  readonly query: Readonly<Record<string, string>>;
  readonly headers: Readonly<Record<string, string>>;
  readonly ip: string;
  json<T = unknown>(): Promise<T>;
  text(): Promise<string>;
  formData(): Promise<FormData>;
}

/** Cookie options for `ctx.response.setCookie`. */
export interface FnCookieOptions {
  maxAge?: number;
  expires?: Date;
  path?: string;
  domain?: string;
  secure?: boolean;
  httpOnly?: boolean;
  sameSite?: 'Strict' | 'Lax' | 'None';
}

/** Response settings. CORS and security headers are owned by the platform and cannot be changed. */
export interface FnResponse {
  /** HTTP status from 200 to 599. */
  setStatus(code: number): FnResponse;
  setHeader(name: string, value: string): FnResponse;
  setCookie(name: string, value: string, options?: FnCookieOptions): FnResponse;
}

/**
 * Structured log. Lines are JSON with tenant, function and request ids; secret-like values are redacted.
 * `debug` lines go to the pod log only; `info`, `warn` and `error` also go to the monitor.
 */
export interface FnLog {
  debug(message: string, data?: Record<string, unknown>): void;
  info(message: string, data?: Record<string, unknown>): void;
  warn(message: string, data?: Record<string, unknown>): void;
  error(message: string, data?: Record<string, unknown>): void;
}

/** Tenant cache. Keys up to 256 chars, values JSON up to 512 KB, TTL 1..604800 seconds. */
export interface FnCache {
  get<T = unknown>(key: string): Promise<T | null>;
  set(key: string, value: unknown, ttlSeconds: number): Promise<void>;
  /** Returns true when a key was removed. */
  delete(key: string): Promise<boolean>;
  /** Adds `by` (integer) to a number and returns the new value. A new key gets the TTL; an existing TTL is kept. */
  increment(key: string, by: number, ttlSeconds: number): Promise<number>;
  /** Sets a new TTL. Returns false when the key does not exist. */
  setExpiry(key: string, ttlSeconds: number): Promise<boolean>;
  /** Reads up to 100 keys at once; missing keys are null. */
  getMany<T = unknown>(keys: string[]): Promise<(T | null)[]>;
}

/** Tenant secrets. */
export interface FnSecrets {
  /** Reads a tenant secret. Throws FN_SECRET_NOT_FOUND when it does not exist. */
  get(name: string): Promise<string>;
}

/** A document of the tenant database. `_id` is an ObjectId unless you set your own. */
export type FnDocument = Record<string, unknown>;

/** An ObjectId (from `ctx.db.newObjectId()`, `ctx.db.toObjectId(hex)` or read from the database). */
export interface FnObjectId {
  toHexString(): string;
}

/** Options of `find`. `limit` defaults to 100 and is capped at 1000. */
export interface FnFindOptions {
  projection?: Record<string, unknown>;
  sort?: Record<string, 1 | -1>;
  limit?: number;
  skip?: number;
}

/** Result of `updateOne` / `updateMany`. */
export interface FnUpdateResult {
  matchedCount: number;
  modifiedCount: number;
  upsertedId: unknown;
}

/** Index keys: field -> 1, -1, 'text', 'hashed' or '2dsphere' (max 8 fields). */
export type FnIndexKeys = Record<string, 1 | -1 | 'text' | 'hashed' | '2dsphere'>;

/** One collection of the tenant database (MongoDB-shaped). Answers are capped at 900 KB. */
export interface FnCollection<T extends FnDocument = FnDocument> {
  find(filter?: FnDocument, options?: FnFindOptions): Promise<T[]>;
  findOne(filter?: FnDocument, options?: Omit<FnFindOptions, 'limit' | 'skip'>): Promise<T | null>;
  insertOne(doc: FnDocument): Promise<{ insertedId: unknown }>;
  /** Max 1000 documents per call. */
  insertMany(docs: FnDocument[]): Promise<{ insertedIds: unknown[] }>;
  updateOne(filter: FnDocument, update: FnDocument | FnDocument[], options?: { upsert?: boolean }): Promise<FnUpdateResult>;
  updateMany(filter: FnDocument, update: FnDocument | FnDocument[], options?: { upsert?: boolean }): Promise<FnUpdateResult>;
  deleteOne(filter: FnDocument): Promise<{ deletedCount: number }>;
  deleteMany(filter: FnDocument): Promise<{ deletedCount: number }>;
  countDocuments(filter?: FnDocument): Promise<number>;
  /**
   * Aggregation with an allow list of stages. Refused: $out, $merge, $function, $accumulator, $where and
   * stages that read other databases or server state.
   */
  aggregate<R = FnDocument>(pipeline: FnDocument[]): Promise<R[]>;
  /** Creates an index (max 20 per collection). Returns its name. */
  createIndex(keys: FnIndexKeys, options?: { name?: string; unique?: boolean; sparse?: boolean; expireAfterSeconds?: number }): Promise<string>;
}

/** Collections, inside or outside a transaction. */
export interface FnDbScope {
  /** Names: letters, digits, `_ . -`, max 120; not `system.*`, no `$`. */
  collection<T extends FnDocument = FnDocument>(name: string): FnCollection<T>;
}

/** The tenant database. */
export interface FnDb extends FnDbScope {
  /**
   * Runs `work` in a transaction: committed when it resolves, aborted when it throws or takes longer than
   * 10 s (FN_DB_TX_EXPIRED). Use only `tx` inside, not `ctx.db`.
   */
  transaction<R>(work: (tx: FnDbScope) => Promise<R>): Promise<R>;
  /** The ObjectId with this 24-char hex text. Throws FN_DB_INVALID for other text. */
  toObjectId(hex: string): FnObjectId;
  /** A new ObjectId. */
  newObjectId(): FnObjectId;
}

/** Tenant channels (names: letters, digits, `_ . : -`, max 128; messages JSON, max 64 KB). */
export interface FnChannels {
  publish(channel: string, message: unknown): Promise<void>;
  /** Listens on a channel of this pod until the returned function is called. */
  subscribe(channel: string, listener: (message: unknown) => void): Promise<() => Promise<void>>;
}

/** Options of a queued run. */
export interface FnQueueOptions {
  /** Run later (max 30 days). */
  delaySeconds?: number;
  /** Same key = runs at most once successfully (and is added only once) within 24 h. */
  idempotencyKey?: string;
}

/** What `ctx.queue.add` / `ctx.schedule.runAt` answer. */
export interface FnQueued {
  messageId: string;
  /** True when the idempotency key was already used: nothing new was queued. */
  duplicate: boolean;
}

/**
 * Background runs of functions with the `action` trigger. At least once: failed runs retry with backoff
 * (5 runs), then go to the dead-letter stream. Make handlers safe to run twice, or use an idempotency key.
 */
export interface FnQueue {
  add(functionId: string, payload?: unknown, options?: FnQueueOptions): Promise<FnQueued>;
}

/** One-off schedules. Cron schedules are declared in the function config (`schedules`). */
export interface FnSchedule {
  /** Runs `functionId` (action trigger) at `time` (max 30 days ahead). */
  runAt(time: Date | number | string, functionId: string, payload?: unknown, options?: { idempotencyKey?: string }): Promise<FnQueued>;
}

/** The WebSocket of a `websocket` trigger run. */
export interface FnWebSocket {
  readonly id: string;
  /** Sends text, or JSON for objects (max 64 KB). */
  send(data: string | object): void;
  close(code?: number, reason?: string): void;
  /** Relays messages of a tenant channel to this socket (max 20 channels per socket). */
  subscribe(channel: string): Promise<void>;
  unsubscribe(channel: string): Promise<void>;
}

/** Input of a `websocket` function. */
export type FnWebSocketEvent = { type: 'open' } | { type: 'message'; data: string } | { type: 'close'; code: number };

/** What started the run. */
export interface FnTrigger {
  type: 'http' | 'action' | 'queue' | 'schedule' | 'websocket';
  /** Inbox entry id (action, queue, schedule). */
  messageId?: string;
  /** 0 on the first run, +1 per retry. */
  attempt?: number;
}

/** Permission checks against the caller's token. */
export interface FnAuth {
  /** Throws 403 FN_FORBIDDEN when the token lacks the permission or role (401 FN_NO_TOKEN without token). */
  requirePermission(permission: string): void;
}

/** Resources shared by request handlers and init hooks. */
export interface FnResources {
  readonly tenantId: string;
  /** Non-secret settings of the tenant (read-only). */
  readonly config: Readonly<Record<string, string>>;
  readonly log: FnLog;
  readonly cache: FnCache;
  readonly secrets: FnSecrets;
  readonly db: FnDb;
  readonly channels: FnChannels;
  readonly queue: FnQueue;
  readonly schedule: FnSchedule;
}

/** Context of one function run. */
export interface FnContext extends FnResources {
  readonly requestId: string;
  readonly functionId: string;
  readonly request: FnRequest;
  readonly response: FnResponse;
  /** Verified token claims, or null when the call has no token. */
  readonly user: FnUser | null;
  /**
   * The caller's raw token (already verified), e.g. to call another API as the caller. Undefined without a caller
   * (actions, queue, schedule, public calls without a token), and for a root admin impersonating the project unless
   * the function setting `allowImpersonatedToken` is true. Never log or store it.
   */
  readonly token: string | undefined;
  readonly auth: FnAuth;
  readonly trigger: FnTrigger;
  /**
   * A ready `@seliseblocks/client` for this project's Blocks APIs, called as the caller: the caller's token is
   * fetched from the platform only when a call needs it. Runs without a caller (actions, queue, schedule, public
   * calls without a token) call without a token. Without a project Blocks API its calls throw FN_BLOCKS_UNAVAILABLE.
   */
  readonly blocks: BlocksClient;
  /** The socket of a `websocket` run, else null. */
  readonly websocket: FnWebSocket | null;
  /** Values of this run, shared by middleware and the function (e.g. a start time set in `before`, read in `after`). */
  readonly state: Record<string, unknown>;
  /** Ends the run with an error answer `{ code, message, fix, requestId }`. */
  throwError(status: number, code: string, message: string, fix?: string): never;
}

/** A function. The default export of a function file. Return a value (JSON) or a `Response`. */
export type FnHandler<I = unknown, O = unknown> = (input: I, ctx: FnContext) => O | Promise<O>;

/** Goes on to the next middleware (or the function). `next(newInput)` replaces the input. Call it at most once. */
export type FnNext = (input?: unknown) => void;

/**
 * `before` runs in `order` after platform auth. Call `next()` to go on; return without calling it to answer
 * right away (the return value is the answer, the function does not run).
 */
export type FnBeforeHook<I = unknown> = (input: I, ctx: FnContext, next: FnNext) => unknown;

/** `after` (HTTP only) runs in reverse order with the result. Return a new result to replace it, or nothing to keep it. */
export type FnAfterHook<I = unknown> = (result: unknown, input: I, ctx: FnContext) => unknown;

/**
 * `error` runs when the function or a later middleware throws. Return an answer to recover; return nothing
 * (or throw) to pass the error on. The caller then gets the standard `{ code, message, fix, requestId }` answer.
 */
export type FnErrorHook<I = unknown> = (error: unknown, input: I, ctx: FnContext) => unknown;

/**
 * A middleware: the default export of a middleware file. The config's `phases` says which hooks run;
 * a listed phase without its hook stops the pod at start.
 *
 * ```ts
 * import type { FnMiddleware } from '@seliseblocks/client/functions';
 * const audit: FnMiddleware = {
 *   before: (_input, ctx, next) => { ctx.state.started = Date.now(); next(); },
 *   after: (_result, _input, ctx) => { ctx.response.setHeader('x-ms', String(Date.now() - Number(ctx.state.started))); },
 *   error: (error, _input, ctx) => { ctx.log.error('failed', { error: String(error) }); },
 * };
 * export default audit;
 * ```
 */
export interface FnMiddleware<I = unknown> {
  before?: FnBeforeHook<I>;
  after?: FnAfterHook<I>;
  error?: FnErrorHook<I>;
}

/** Init hooks (default export of the app's init file). */
export interface InitHooks {
  /** Runs once before the pod reports ready. A throw stops the pod. */
  onStart?(ctx: FnResources): void | Promise<void>;
  /** Runs once on shutdown, after in-flight requests finished (with a time limit). */
  onStop?(ctx: FnResources): void | Promise<void>;
}
