import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import test from "node:test";
import ts from "typescript";
import { writeAuthPages } from "../dist/lib/scaffold-web/auth-pages.js";
import { writeBlocksLib } from "../dist/lib/scaffold-web/blocks-lib.js";
import { writeRootFiles } from "../dist/lib/scaffold-web/root-files.js";

// The `blocks new web` session check and callback (report bf43a0f5) and its
// dependency set (report 9a22a816). The generated TypeScript is transpiled and
// run here against a mocked SDK, React and app modules.

const flush = () => new Promise((resolveFlush) => setImmediate(resolveFlush));

/** Per-test behaviour of the mocks; every mock reads it at call time. */
let harness;

function resetHarness() {
  harness = {
    events: [],
    sdk: {
      auth: {
        idp: { callback: async () => ({}) },
        isAuthenticated: async () => false,
        userInfo: async () => ({})
      }
    },
    state: { sets: [] }
  };
  globalThis.__scaffoldTestHarness = harness;
}

const memoryStorage = () => {
  const values = new Map();
  return {
    getItem: (key) => (values.has(key) ? values.get(key) : null),
    removeItem: (key) => values.delete(key),
    setItem: (key, value) => values.set(key, String(value))
  };
};

function transpile(source) {
  return ts.transpileModule(source, {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 }
  }).outputText;
}

async function writeModule(dir, name, source, rewrites = {}) {
  let js = source;
  for (const [from, to] of Object.entries(rewrites)) js = js.replaceAll(`from "${from}"`, `from "${to}"`);
  await writeFile(join(dir, name), js);
  return await import(pathToFileURL(join(dir, name)).href);
}

const H = "globalThis.__scaffoldTestHarness";

/** Generates the scaffold's auth module and CallbackPage, and loads both with mocks around them. */
async function loadScaffold() {
  const root = await mkdtemp(join(tmpdir(), "blocks-scaffold-auth-"));
  await writeBlocksLib(root);
  await writeAuthPages(root);
  const out = await mkdtemp(join(tmpdir(), "blocks-scaffold-auth-js-"));

  globalThis.sessionStorage = memoryStorage();
  globalThis.window = { location: { href: "https://app.example.test/login/callback?code=x" } };
  await writeModule(out, "client.mjs", `export const blocksClient = { get auth() { return ${H}.sdk.auth; } };\n`);
  await writeModule(out, "config.mjs", "export const blocksConfig = { oidcClientId: \"client-id\" };\n");
  await writeModule(out, "jwt.mjs", transpile(await readFile(join(root, "src/lib/blocks/jwt.ts"), "utf8")));
  const auth = await writeModule(out, "auth.mjs", transpile(await readFile(join(root, "src/lib/blocks/auth.ts"), "utf8")), {
    "./client": "./client.mjs",
    "./config": "./config.mjs",
    "./jwt": "./jwt.mjs"
  });

  await writeModule(out, "react.mjs", [
    `export function useEffect(effect) { ${H}.effects.push(effect); }`,
    "const refs = new Map();",
    "export function useRef(initial) { if (!refs.has(globalThis.__scaffoldTestHarness)) refs.set(globalThis.__scaffoldTestHarness, { current: initial }); return refs.get(globalThis.__scaffoldTestHarness); }",
    `export function useState(initial) { const s = ${H}.state; return ["value" in s ? s.value : initial, (next) => { s.value = next; s.sets.push(next); }]; }`,
    ""
  ].join("\n"));
  await writeModule(out, "jsx-runtime.mjs", "export const jsx = (type, props) => ({ props, type });\nexport const jsxs = jsx;\nexport const Fragment = \"Fragment\";\n");
  await writeModule(out, "auth-provider.mjs", `export const useAuth = () => ({ refresh: () => ${H}.refresh() });\n`);
  await writeModule(out, "auth-lib.mjs", `export const completeLogin = (url) => ${H}.completeLogin(url);\n`);
  await writeModule(out, "i18n.mjs", "export const useT = () => ({ t: (key) => `t:${key}` });\n");
  await writeModule(out, "ui.mjs", "export const Alert = \"Alert\";\nexport const LoadingScreen = \"LoadingScreen\";\n");
  const callbackPage = await writeModule(out, "CallbackPage.mjs", transpile(await readFile(join(root, "src/features/auth/CallbackPage.tsx"), "utf8")), {
    "react": "./react.mjs",
    "react/jsx-runtime": "./jsx-runtime.mjs",
    "../../app/providers/AuthProvider": "./auth-provider.mjs",
    "../../lib/blocks/auth": "./auth-lib.mjs",
    "../../lib/i18n/LocalizationProvider": "./i18n.mjs",
    "../../shared/ui/Alert": "./ui.mjs",
    "../../shared/ui/LoadingScreen": "./ui.mjs"
  });

  await rm(root, { force: true, recursive: true });
  test.after(() => rm(out, { force: true, recursive: true }));
  return { auth, CallbackPage: callbackPage.CallbackPage };
}

resetHarness();
const { auth, CallbackPage } = await loadScaffold();

function sdkSession({ authenticated, claims, onUserInfo }) {
  harness.sdk.auth.isAuthenticated = async () => {
    harness.events.push("isAuthenticated");
    if (authenticated instanceof Error) throw authenticated;
    return authenticated;
  };
  harness.sdk.auth.userInfo = async () => {
    harness.events.push("userInfo");
    onUserInfo?.();
    if (claims instanceof Error) throw claims;
    return claims;
  };
}

test("session check: a 2xx auth/me with claims signs the user in (H6)", async () => {
  resetHarness();
  sdkSession({ authenticated: true, claims: { email: "a@example.test", sub: "user-1" } });
  assert.deepEqual(await auth.fetchSessionClaims(), { email: "a@example.test", sub: "user-1" });
  assert.deepEqual(harness.events, ["isAuthenticated", "userInfo"]);
});

test("session check: a non-2xx auth/me is signed out and the body is never read as claims (C1)", async () => {
  resetHarness();
  // userInfo() resolves a 401 body without throwing -- the bug was treating it as claims.
  sdkSession({ authenticated: false, claims: {} });
  assert.equal(await auth.fetchSessionClaims(), undefined);
  assert.deepEqual(harness.events, ["isAuthenticated"]);
});

test("session check: claims without a string sub, or with an error, are refused (A3 guard)", async () => {
  for (const claims of [{ error: "invalid_token" }, { error: "invalid_token", sub: "user-1" }, {}, { sub: 42 }]) {
    resetHarness();
    // The session expired between the two calls: auth/me answered 2xx, then 401.
    sdkSession({ authenticated: true, claims });
    assert.equal(await auth.fetchSessionClaims(), undefined, JSON.stringify(claims));
  }
});

test("session check: a network failure in either call fails closed (C3)", async () => {
  resetHarness();
  sdkSession({ authenticated: new TypeError("Failed to fetch"), claims: { sub: "user-1" } });
  assert.equal(await auth.fetchSessionClaims(), undefined);
  resetHarness();
  sdkSession({ authenticated: true, claims: new TypeError("Failed to fetch") });
  assert.equal(await auth.fetchSessionClaims(), undefined);
});

test("completeLogin: isSuccess:false or error is a failed sign-in with IAM's reason (C2)", async () => {
  const cases = [
    [{ errors: { code: ["Authorization code expired."] }, isSuccess: false }, "Authorization code expired."],
    [{ errors: ["Client not allowed."], isSuccess: false }, "Client not allowed."],
    [{ errors: "Tenant disabled.", isSuccess: false }, "Tenant disabled."],
    [{ isSuccess: false }, undefined],
    [{ error: "access_denied", error_description: "User cancelled." }, "User cancelled."],
    [{ error: "access_denied" }, "access_denied"]
  ];
  for (const [response, message] of cases) {
    resetHarness();
    harness.sdk.auth.idp.callback = async () => response;
    sessionStorage.setItem("blocks-app:oidc-return-to", "/profile");
    assert.deepEqual(await auth.completeLogin("https://app.example.test/login/callback?code=x"), { message, ok: false }, JSON.stringify(response));
  }
});

test("completeLogin: a network failure on the callback is a failed sign-in, not a hang (C2)", async () => {
  resetHarness();
  harness.sdk.auth.idp.callback = async () => { throw new TypeError("Failed to fetch"); };
  assert.deepEqual(await auth.completeLogin("https://app.example.test/login/callback?code=x"), { ok: false });
});

test("completeLogin: an accepted callback returns the stored path", async () => {
  resetHarness();
  harness.sdk.auth.idp.callback = async () => ({ isSuccess: true });
  sessionStorage.setItem("blocks-app:oidc-return-to", "/profile");
  assert.deepEqual(await auth.completeLogin("https://app.example.test/login/callback?code=x"), { ok: true, returnTo: "/profile" });
});

function renderCallback() {
  harness.effects = [];
  const navigations = [];
  const view = CallbackPage({ onNavigate: (path) => { harness.events.push(`navigate:${path}`); navigations.push(path); } });
  for (const effect of harness.effects) effect();
  return { navigations, view };
}

test("CallbackPage waits for the session check before navigating (H7)", async () => {
  resetHarness();
  let finishRefresh;
  harness.completeLogin = async () => ({ ok: true, returnTo: "/profile" });
  harness.refresh = () => {
    harness.events.push("refresh:start");
    return new Promise((resolveRefresh) => { finishRefresh = () => { harness.events.push("refresh:done"); resolveRefresh(); }; });
  };
  const { navigations } = renderCallback();
  await flush();
  assert.deepEqual(harness.events, ["refresh:start"]);
  assert.deepEqual(navigations, []);
  finishRefresh();
  await flush();
  assert.deepEqual(harness.events, ["refresh:start", "refresh:done", "navigate:/profile"]);
});

test("CallbackPage shows a refused callback and stays put (C2)", async () => {
  for (const [result, shown] of [[{ message: "User cancelled.", ok: false }, "User cancelled."], [{ ok: false }, "t:auth.failed"]]) {
    resetHarness();
    harness.completeLogin = async () => result;
    harness.refresh = async () => { harness.events.push("refresh"); };
    const { navigations } = renderCallback();
    await flush();
    assert.deepEqual(harness.state.sets, [shown]);
    assert.deepEqual(navigations, []);
    assert.deepEqual(harness.events, []);
    // Re-rendered with the error, the page shows it with the existing translated heading.
    const errorView = JSON.stringify(CallbackPage({ onNavigate: () => undefined }));
    assert.match(errorView, /t:auth\.failed/);
    assert.ok(errorView.includes(JSON.stringify(shown).slice(1, -1)));
  }
});

test("scaffold package.json: picomatch ^4.0.7 is the only dependency change (H8, C10)", async () => {
  const root = await mkdtemp(join(tmpdir(), "blocks-scaffold-pkg-"));
  await writeRootFiles(root, {
    apiUrl: "https://blocksapi.example.test",
    appDomain: "https://app.example.test",
    devPort: 5173,
    name: "app",
    oidcUrl: "https://iam.example.test",
    xBlocksKey: "tenant-1"
  });
  const pkg = JSON.parse(await readFile(join(root, "package.json"), "utf8"));
  await rm(root, { force: true, recursive: true });
  assert.deepEqual(pkg.dependencies, {
    "@radix-ui/react-dropdown-menu": "^2.1.24",
    "@seliseblocks/client": "^0.3.0",
    "@tanstack/react-query": "^5.101.4",
    clsx: "^2.1.1",
    "lucide-react": "^1.28.0",
    react: "^18.3.1",
    "react-dom": "^18.3.1",
    "tailwind-merge": "^3.6.0"
  });
  assert.deepEqual(pkg.devDependencies, {
    "@types/node": "^22.0.0",
    "@types/react": "^18.3.31",
    "@types/react-dom": "^18.3.7",
    "@vitejs/plugin-react": "^6.0.5",
    autoprefixer: "^10.5.4",
    picomatch: "^4.0.7",
    postcss: "^8.5.25",
    selfsigned: "^2.4.1",
    tailwindcss: "^3.4.17",
    typescript: "^5.9.3",
    vite: "^8.2.0"
  });
});
