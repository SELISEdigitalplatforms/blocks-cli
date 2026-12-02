// Compile-only check: a sample handler, middleware and init file written against the public types.
import type {
  FnContext, FnHandler, FnMiddleware, FnWebSocketEvent, InitHooks
} from "../../src/functions.js";

type OrderInput = { item: string };

export const create: FnHandler<OrderInput, { id: unknown }> = async (input, ctx: FnContext) => {
  ctx.auth.requirePermission("orders::create");
  if (!input.item) ctx.throwError(400, "ORDER_INVALID", "item is required", "Send an item name");
  const { insertedId } = await ctx.db.collection("orders").insertOne({ item: input.item, by: ctx.user?.sub });
  await ctx.cache.increment("orders", 1, 3600);
  await ctx.queue.add("send-mail", { orderId: insertedId }, { idempotencyKey: `mail-${String(insertedId)}` });
  await ctx.schedule.runAt(Date.now() + 60_000, "reminder", { orderId: insertedId });
  await ctx.channels.publish("orders", { id: insertedId });
  const region: string | undefined = ctx.config.REGION;
  ctx.response.setStatus(201).setHeader("x-region", region ?? "none");
  const me = await ctx.blocks.iam.me();
  ctx.log.info("created", { me, requestId: ctx.requestId, tenant: ctx.tenantId, fn: ctx.functionId });
  return { id: insertedId };
};

export const chat: FnHandler<FnWebSocketEvent> = async (event, ctx) => {
  if (event.type === "open") await ctx.websocket?.subscribe(`room.${ctx.request.params.room}`);
};

export const audit: FnMiddleware = {
  before: (_input, ctx, next) => { ctx.state.started = Date.now(); next(); },
  after: (_result, _input, ctx) => { ctx.response.setHeader("x-ms", String(Date.now() - Number(ctx.state.started))); },
  error: (error, _input, ctx) => { ctx.log.error("failed", { error: String(error) }); }
};

export const init: InitHooks = {
  onStart: async (ctx) => { ctx.log.info("start", { tenant: ctx.tenantId }); }
};

// The old sandbox names are gone.
// @ts-expect-error ctx.env no longer exists
export const noEnv: FnHandler = (_input, ctx) => ctx.env;
