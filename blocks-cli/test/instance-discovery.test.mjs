import assert from "node:assert/strict";
import test from "node:test";
import { DISCOVERY_MAX_BYTES, discoverInstance, parseDocument, parseRuntimeConfig, validateIamDiscovery } from "../dist/lib/instance-discovery.js";
import { checkInstanceVersion, platformInRange, SUPPORTED_PLATFORM_RANGE } from "../dist/lib/instance-version.js";
import { defaultNameFromHost, deriveIamOrigin, deriveOsOrigin, parseInstanceOrigin, slugifyInstanceName } from "../dist/lib/instances.js";

// Discovery (#91, spec 6.3) with an injected fetch: no request leaves the process.

function stubFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, init = {}) => {
    calls.push({ url, init });
    const route = routes[url];
    if (!route) throw new TypeError(`fetch failed (stub: no route for ${url})`);
    if (route instanceof Error) throw route;
    const body = route.body === undefined ? "" : typeof route.body === "string" ? route.body : JSON.stringify(route.body);
    return new Response(route.status === 204 ? null : body, { status: route.status ?? 200, headers: route.headers ?? { "content-type": "application/json" } });
  };
  return { calls, fetchImpl };
}

const doc = (overrides = {}) => ({
  schemaVersion: 1,
  name: "Acme Blocks",
  serviceVersion: "v4",
  platformVersion: null,
  apiBaseUrl: "https://api.acme.test/",
  apiRouting: "gateway",
  iamBaseUrl: "https://iam.acme.test",
  osBaseUrl: null,
  rootTenantId: "acmekey",
  clients: { cli: null, console: "console", localization: null },
  ...overrides
});

test("H3: host rules port the extension (api./iam./os., dev-/stg- prefixes)", () => {
  assert.equal(deriveOsOrigin("https://api.acme.test"), "https://os.acme.test");
  assert.equal(deriveOsOrigin("https://dev-api.blocksdevelopers.com"), "https://dev-os.blocksdevelopers.com");
  assert.equal(deriveOsOrigin("https://iam.acme.test"), "https://os.acme.test");
  assert.equal(deriveOsOrigin("https://stg-os.acme.test/path"), "https://stg-os.acme.test");
  assert.equal(deriveOsOrigin("https://api.blocks-os.com"), "https://os.blocks-os.com", "the -os. inside the domain is not an os host");
  assert.equal(deriveOsOrigin("https://portal.acme.test"), null);
  assert.equal(deriveIamOrigin("https://dev-api.blocksdevelopers.com"), "https://dev-iam.blocksdevelopers.com");
  assert.equal(deriveIamOrigin("https://os.acme.test"), "https://iam.acme.test");
  assert.equal(defaultNameFromHost("os.acme.com"), "acme");
  assert.equal(slugifyInstanceName("SELISE Blocks (dev)"), "selise-blocks-dev");
});

test("H3: an API host without blocks.json is retried on the derived os origin", async () => {
  const { calls, fetchImpl } = stubFetch({
    "https://api.acme.test/.well-known/blocks.json": { status: 404 },
    "https://os.acme.test/.well-known/blocks.json": { body: doc() }
  });
  const found = await discoverInstance("https://api.acme.test", fetchImpl);
  assert.deepEqual(calls.map((call) => call.url), ["https://api.acme.test/.well-known/blocks.json", "https://os.acme.test/.well-known/blocks.json"]);
  assert.equal(found.source, "discovery");
  assert.equal(found.apiBaseUrl, "https://api.acme.test", "trailing slash removed");
  assert.equal(found.osBaseUrl, "https://os.acme.test", "a null osBaseUrl falls back to the origin the document came from");
  assert.equal(found.clientId, undefined, "clients.cli null: the caller must supply the CLI client");
  assert.equal(found.platformVersion, undefined);
  assert.equal(found.suggestedName, "acme-blocks");
});

test("H4: runtime-config.js is read with the extension's rule; placeholders count as absent", async () => {
  assert.deepEqual(parseRuntimeConfig('{ BLOCKS_PUBLIC_API_BASE_URL: "https://api.x.test", "BLOCKS_IAM_BASE_URL": \'https://iam.x.test\', BLOCKS_X_BLOCKS_KEY: "__BLOCKS_X_BLOCKS_KEY__" }'), {
    apiBaseUrl: "https://api.x.test",
    apiKey: undefined,
    iamBaseUrl: "https://iam.x.test"
  });
  const { fetchImpl } = stubFetch({
    "https://os.x.test/.well-known/blocks.json": { status: 404 },
    "https://os.x.test/runtime-config.js": { body: 'window.__BLOCKS_ENV__={BLOCKS_PUBLIC_API_BASE_URL:"https://api.x.test",BLOCKS_IAM_BASE_URL:"https://iam.x.test",BLOCKS_X_BLOCKS_KEY:"__K__"}' }
  });
  await assert.rejects(discoverInstance("https://os.x.test", fetchImpl), (error) => {
    assert.equal(error.code, "instance_discovery_failed");
    assert.match(error.message, /runtime-config\.js \(200, missing/);
    return true;
  });
});

test("C3: not JSON, an unknown schemaVersion, a missing required field or a body over 256 KiB is instance_discovery_invalid", async () => {
  const cases = [
    [{ body: "{not json", headers: { "content-type": "application/json" } }, /not JSON/],
    [{ body: doc({ schemaVersion: 2 }) }, /unknown schemaVersion 2/],
    [{ body: doc({ apiBaseUrl: undefined }) }, /required field 'apiBaseUrl' is missing/],
    [{ body: doc({ rootTenantId: "__BLOCKS_X_BLOCKS_KEY__" }) }, /required field 'rootTenantId' is missing/],
    [{ body: doc({ iamBaseUrl: "http://iam.acme.test" }) }, /'iamBaseUrl' is not https/],
    [{ body: "x".repeat(300 * 1024), headers: { "content-type": "application/json" } }, /larger than 256 KiB/],
    [{ body: "x".repeat(10), headers: { "content-type": "application/json", "content-length": String(DISCOVERY_MAX_BYTES + 1) } }, /larger than 256 KiB/]
  ];
  for (const [route, message] of cases) {
    const { fetchImpl } = stubFetch({ "https://os.acme.test/.well-known/blocks.json": route });
    await assert.rejects(discoverInstance("https://os.acme.test", fetchImpl), (error) => {
      assert.equal(error.code, "instance_discovery_invalid");
      assert.match(error.message, message);
      return true;
    });
  }
  assert.throws(() => parseDocument([], "u"), /not a JSON object/);
});

test("C4: IAM discovery that is HTML, lacks device_authorization_endpoint or has a foreign issuer is instance_iam_unreachable", async () => {
  const url = "https://iam.acme.test/acmekey/.well-known/openid-configuration";
  const cases = [
    [{ body: "<!doctype html><title>IAM</title>", headers: { "content-type": "text/html" } }, /not JSON/],
    [{ body: { issuer: "https://iam.acme.test/acmekey" } }, /device_authorization_endpoint/],
    [{ body: { issuer: "https://evil.test/acmekey", device_authorization_endpoint: "https://evil.test/d" } }, /issuer is not under/],
    [{ status: 404, body: "" }, /HTTP 404/],
    [new TypeError("fetch failed"), /network error/]
  ];
  for (const [route, message] of cases) {
    const { fetchImpl } = stubFetch({ [url]: route });
    await assert.rejects(validateIamDiscovery("https://iam.acme.test/", "acmekey", fetchImpl), (error) => {
      assert.equal(error.code, "instance_iam_unreachable");
      assert.match(error.message, message);
      return true;
    });
  }
  const { fetchImpl } = stubFetch({ [url]: { body: { issuer: "https://iam.acme.test/acmekey", device_authorization_endpoint: "https://iam.acme.test/api/oidc/device_authorization" } } });
  await validateIamDiscovery("https://iam.acme.test", "acmekey", fetchImpl);
});

test("C12: redirects only to https and at most 3; requests carry no credentials, cookies or x-blocks-key", async () => {
  const redirect = (location) => ({ status: 302, headers: { location } });
  let stub = stubFetch({ "https://os.acme.test/.well-known/blocks.json": redirect("http://os.acme.test/.well-known/blocks.json") });
  await assert.rejects(discoverInstance("https://os.acme.test", stub.fetchImpl), (error) => error.code === "instance_discovery_failed" && /non-https/.test(error.message));

  stub = stubFetch({
    "https://os.acme.test/.well-known/blocks.json": redirect("https://os.acme.test/a"),
    "https://os.acme.test/a": redirect("https://os.acme.test/b"),
    "https://os.acme.test/b": redirect("https://os.acme.test/c"),
    "https://os.acme.test/c": redirect("https://os.acme.test/d")
  });
  await assert.rejects(discoverInstance("https://os.acme.test", stub.fetchImpl), (error) => error.code === "instance_discovery_failed" && /more than 3 times/.test(error.message));

  stub = stubFetch({
    "https://os.acme.test/.well-known/blocks.json": redirect("https://cdn.acme.test/blocks.json"),
    "https://cdn.acme.test/blocks.json": { body: doc() }
  });
  const found = await discoverInstance("https://os.acme.test", stub.fetchImpl);
  assert.equal(found.osBaseUrl, "https://os.acme.test", "a redirect never becomes the instance's console host");
  for (const { init } of stub.calls) {
    assert.equal(init.credentials, "omit");
    assert.equal(init.redirect, "manual");
    assert.deepEqual(Object.keys(init.headers), ["Accept"]);
    assert.ok(init.signal, "every request has a timeout");
  }
});

test("C1: parseInstanceOrigin refuses non-https except loopback, and strips path and query", () => {
  assert.equal(parseInstanceOrigin("os.acme.test"), "https://os.acme.test");
  assert.equal(parseInstanceOrigin("https://os.acme.test/x?y=1"), "https://os.acme.test");
  assert.equal(parseInstanceOrigin("http://localhost:8080/"), "http://localhost:8080");
  assert.equal(parseInstanceOrigin("http://127.0.0.1:9"), "http://127.0.0.1:9");
  for (const url of ["http://os.acme.test", "ftp://os.acme.test", "http://10.0.0.1"]) {
    assert.throws(() => parseInstanceOrigin(url), (error) => error.code === "instance_url_insecure");
  }
});

test("C5: version policy (v4 only, gateway only, platform range warns or refuses when strict)", () => {
  assert.ok(platformInRange("2026.12.0", SUPPORTED_PLATFORM_RANGE));
  assert.ok(platformInRange("2027.6.3", SUPPORTED_PLATFORM_RANGE));
  assert.ok(!platformInRange("2026.11.9", SUPPORTED_PLATFORM_RANGE));
  assert.ok(!platformInRange("2028.0.0", SUPPORTED_PLATFORM_RANGE));
  assert.ok(!platformInRange("not-a-version", SUPPORTED_PLATFORM_RANGE));

  assert.throws(() => checkInstanceVersion({ serviceVersion: "v1" }, "x"), (error) => error.code === "instance_unsupported_version");
  assert.throws(() => checkInstanceVersion({ serviceVersion: "v4", apiRouting: "os-host" }, "x"), (error) => error.code === "instance_routing_unsupported");
  const warnings = [];
  checkInstanceVersion({ serviceVersion: "v4", platformVersion: "2025.1.0" }, "'x'", { strict: false, warn: (message) => warnings.push(message) });
  checkInstanceVersion({ serviceVersion: "v4" }, "'x'", { strict: true, warn: (message) => warnings.push(message) });
  assert.deepEqual(warnings, [`Instance 'x' runs Blocks 2025.1.0; this CLI supports ${SUPPORTED_PLATFORM_RANGE}. Some commands may fail.`]);
  assert.throws(() => checkInstanceVersion({ serviceVersion: "v4", platformVersion: "2025.1.0" }, "x", { strict: true }), (error) => error.code === "instance_unsupported_version");
});
