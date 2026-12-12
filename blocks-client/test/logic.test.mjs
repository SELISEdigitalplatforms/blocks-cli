import assert from "node:assert/strict";
import test from "node:test";
import { BlocksApiError, BlocksFunctionError, createBlocksClient } from "../dist/index.js";

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json", ...headers }, status });
}

function client(handler, extra = {}) {
  const calls = [];
  const blocks = createBlocksClient({
    accessToken: () => "user-token",
    apiUrl: "https://api.example.test/",
    fetch: async (url, init) => {
      const call = { url: String(url), init, headers: Object.fromEntries(new Headers(init.headers)) };
      calls.push(call);
      return handler(call, calls.length);
    },
    xBlocksKey: "tenant-1",
    ...extra
  });
  return { blocks, calls };
}

test("functions.url and proxy.url compose the public gateway routes", () => {
  const { blocks } = client(() => json({}));
  assert.equal(blocks.logic.functions.url("fn-1"), "https://api.example.test/api/fn/fn-1");
  assert.equal(blocks.logic.functions.url("fn-1", "/orders/42/"), "https://api.example.test/api/fn/fn-1/orders/42");
  assert.equal(blocks.logic.functions.url("/shop/orders/"), "https://api.example.test/api/fn/shop/orders");
  assert.throws(() => blocks.logic.functions.url(""), /required/);
  assert.equal(blocks.logic.proxy.url("stripe", "charges"), "https://api.example.test/logic/v4/proxy/gateway/stripe/charges");
});

test("functions.invoke returns the synchronous answer with status, headers and body", async () => {
  const { blocks, calls } = client(() => json({ order: 42 }, 201, { "x-request-id": "req-1" }));
  const result = await blocks.logic.functions.invoke("fn-1", {
    method: "POST", path: "orders", query: { tag: ["a", "b"] }, body: { id: 42 }
  });
  assert.equal(result.status, 201);
  assert.deepEqual(result.body, { order: 42 });
  assert.equal(result.requestId, "req-1");
  assert.equal(calls[0].url, "https://api.example.test/api/fn/fn-1/orders?tag=a&tag=b");
  assert.equal(calls[0].init.method, "POST");
  assert.equal(calls[0].init.body, "{\"id\":42}");
  assert.equal(calls[0].headers.prefer, undefined, "no Prefer header: answers are always synchronous");
  assert.equal(calls[0].headers.authorization, "Bearer user-token");
  assert.equal(calls[0].headers["x-blocks-key"], "tenant-1");
});

test("functions.call returns the value, calls a custom route path and honours auth:false", async () => {
  const { blocks, calls } = client(() => json({ total: 7 }));
  assert.deepEqual(await blocks.logic.functions.call("shop/orders/42", { method: "GET", auth: false }), { total: 7 });
  assert.equal(calls[0].url, "https://api.example.test/api/fn/shop/orders/42");
  assert.equal(calls[0].init.method, "GET");
  assert.equal(calls[0].headers.authorization, undefined);
  assert.equal(calls[0].headers["x-blocks-key"], "tenant-1");
});

test("a 202 is just a status now: no polling", async () => {
  const { blocks, calls } = client(() => json({ queued: true }, 202));
  const result = await blocks.logic.functions.invoke("fn-1");
  assert.equal(result.status, 202);
  assert.deepEqual(result.body, { queued: true });
  assert.equal(calls.length, 1);
});

test("functions.invoke maps the platform error body to BlocksFunctionError", async () => {
  const body = { code: "FN_FORBIDDEN", message: "Missing permission", fix: "Ask an admin for the role", requestId: "req-9" };
  const { blocks } = client(() => json(body, 403));
  await assert.rejects(blocks.logic.functions.call("fn-1"), (error) => {
    assert.ok(error instanceof BlocksFunctionError);
    assert.ok(error instanceof BlocksApiError);
    assert.equal(error.status, 403);
    assert.equal(error.code, "FN_FORBIDDEN");
    assert.equal(error.fix, "Ask an admin for the role");
    assert.equal(error.requestId, "req-9");
    assert.deepEqual(error.body, body);
    assert.equal(error.retryable, false);
    assert.equal(error.retryAfterSeconds, undefined);
    return true;
  });
});

test("a 503 that needs someone to act (paused, not set up) is not retryable", async () => {
  for (const code of ["FN_TENANT_PAUSED", "FN_FUNCTION_PAUSED", "FN_PROJECT_NOT_READY"]) {
    const { blocks } = client(() => json({ code, message: "Stopped", fix: "Ask the owner", requestId: "req-p" }, 503, { "retry-after": "5" }));
    await assert.rejects(blocks.logic.functions.call("fn-1"), (error) => {
      assert.equal(error.code, code);
      assert.equal(error.retryable, false, code);
      return true;
    });
  }
});

test("a 503 FN_WAKING or 429 is retryable and carries Retry-After", async () => {
  const waking = { code: "FN_WAKING", message: "Starting", fix: "Retry in a few seconds", requestId: "req-w" };
  const { blocks } = client(() => json(waking, 503, { "retry-after": "5" }));
  await assert.rejects(blocks.logic.functions.call("fn-1"), (error) => {
    assert.ok(error instanceof BlocksFunctionError);
    assert.equal(error.code, "FN_WAKING");
    assert.equal(error.retryable, true);
    assert.equal(error.retryAfterSeconds, 5);
    return true;
  });
  const limited = client(() => json({ ...waking, code: "FN_RATE_LIMIT" }, 429, { "retry-after": "soon" }));
  await assert.rejects(limited.blocks.logic.functions.call("fn-1"), (error) => {
    assert.equal(error.retryable, true);
    assert.equal(error.retryAfterSeconds, undefined, "an unreadable Retry-After is left out");
    return true;
  });
  for (const bad of ["-1", "1.5", "0x10", " "]) {
    const odd = client(() => json(waking, 503, { "retry-after": bad }));
    await assert.rejects(odd.blocks.logic.functions.call("fn-1"), (error) => {
      assert.equal(error.retryAfterSeconds, undefined, `Retry-After '${bad}' is neither seconds nor a date`);
      return true;
    });
  }
});

test("functions.invoke throws a plain BlocksApiError for a non-platform error body", async () => {
  const { blocks } = client(() => new Response("<html>bad gateway</html>", { status: 502, headers: { "content-type": "text/html" } }));
  await assert.rejects(blocks.logic.functions.invoke("fn-1"), (error) => {
    assert.ok(error instanceof BlocksApiError);
    assert.ok(!(error instanceof BlocksFunctionError));
    assert.equal(error.status, 502);
    return true;
  });
});

test("functions.invokeRaw never throws on a non-2xx status", async () => {
  const { blocks } = client(() => json({ code: "FN_RATE_LIMIT", message: "m", fix: "f", requestId: "r" }, 429));
  const response = await blocks.logic.functions.invokeRaw("fn-1");
  assert.equal(response.status, 429);
});

test("proxy.request calls the gateway route and throws on a gateway refusal", async () => {
  const { blocks, calls } = client((call, n) => n === 1
    ? json({ data: [1] })
    : json({ code: "PROXY_GATEWAY_RATELIMITED", message: "slow down" }, 429, { "retry-after": "3" }));
  assert.deepEqual(await blocks.logic.proxy.request("stripe", { path: "charges", query: { limit: 1 } }), { data: [1] });
  assert.equal(calls[0].url, "https://api.example.test/logic/v4/proxy/gateway/stripe/charges?limit=1");
  assert.equal(calls[0].init.method, "GET");

  const raw = await blocks.logic.proxy.requestRaw("stripe", { method: "POST", body: { a: 1 } });
  assert.equal(raw.status, 429);
  assert.equal(raw.headers.get("retry-after"), "3");
});

test("http.request still forces Accept: application/json", async () => {
  const { blocks, calls } = client(() => json({ ok: true }));
  await blocks.http.request("/iam/v4/iam/me", { headers: { Accept: "text/plain" } });
  assert.equal(calls[0].headers.accept, "application/json");
});

test("function and proxy routes trim slashes from the sub-path, also on a long run of them", async () => {
  const { trimSlashes } = await import("../dist/logic/route.js");
  assert.equal(trimSlashes("//orders/42//"), "orders/42");
  assert.equal(trimSlashes("/"), "");
  assert.equal(trimSlashes(""), "");
  const long = "/".repeat(100_000) + "x";
  const started = Date.now();
  assert.equal(trimSlashes(long + "/".repeat(100_000)), "x");
  assert.ok(Date.now() - started < 200, "linear, not quadratic");
});
