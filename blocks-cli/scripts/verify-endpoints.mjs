#!/usr/bin/env node
// Endpoint sweep: every route+verb the CLI sends, checked against the actual
// ASP.NET controllers in the sibling service repos: blocks-os-net-react (the
// os, data, logic, localization and monitor areas), blocks-iam and
// blocks-release. blocks-os, blocks-data, blocks-logic, blocks-monitor and
// blocks-localization are retired (merged into blocks-os-net-react) and are
// never read, even when a checkout of one is still lying around.
//
// Motivation: the 0.4.x releases fixed two whole classes of bug this check
// would have caught mechanically -- every `release` command 404ing on a stale
// `/api` base segment, and `storage config delete` sending DELETE at an
// endpoint the server declares as POST. Skill prose and CHANGELOG claims are
// written from the server source; when the server moves, this is the tripwire.
//
// Scope: route template + HTTP verb only. Binding (FromQuery vs FromBody),
// DTO field names and replace-vs-patch semantics still need a human read of
// the service -- see AGENTS.md.
//
// Service repos are looked up as siblings of this git repo's parent
// (../../blocks-iam etc.). A missing repo is reported and skipped, so this
// stays runnable from a CLI-only checkout; it only FAILS on a real mismatch
// against a repo that is present. Run: npm run verify:endpoints
import { readFileSync, readdirSync, existsSync, realpathSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const NET_REACT = "blocks-os-net-react";
const AREA_CONTROLLERS = "server/src/Hosts/Api/Controllers";

/**
 * blocks-os-net-react serves each area from its own controller folder. Its AreaRouteConvention
 * puts every controller there under `<area>/`, so a route is only ever served by the area whose
 * folder declares it (Os/MailController and Logic/MailController are different routes).
 */
function area(folder) {
  return { repo: NET_REACT, controllersDir: `${AREA_CONTROLLERS}/${folder}`, areaRouting: true };
}

// Gateway service segment -> the repo and folder whose controllers serve it.
export const SERVICES = {
  data: area("Data"),
  iam: { repo: "blocks-iam", controllersDir: "server" },
  localization: area("Localization"),
  logic: area("Logic"),
  // No CLI command calls /monitor/v4 yet; mapped so the first one is checked.
  monitor: area("Monitor"),
  os: area("Os"),
  release: { repo: "blocks-release", controllersDir: "server" }
};

// Constants the CLI builds paths from; kept in sync with the source of each.
const PATH_CONSTANTS = {
  "${LOCALIZATION_API}": "/localization/v4",
  "${OS_CAPTCHA_API}": "/os/v4/captcha",
  "${OS_SECRETS_API}": "/os/v4/Secrets",
  "${RELEASE_API}": "/release/v4"
};

// Server-side folders that never hold live controllers: test projects and the history of the merge.
const NOT_SERVED_DIRS = ["tests", "Tests", "import"];

// ---------------------------------------------------------------- CLI side --
function* walk(dir, filter, skipDirs = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (["obj", "bin", "node_modules", "dist"].includes(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!skipDirs.includes(entry.name)) yield* walk(path, filter, skipDirs);
    } else if (filter(path)) yield path;
  }
}

/** Reads the balanced argument list of one blocksRequest(...) call, string-aware. */
function callText(source, openParen) {
  let depth = 0;
  let quote = null;
  for (let i = openParen; i < source.length; i += 1) {
    const ch = source[i];
    if (quote) {
      if (ch === "\\") i += 1;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === "`") quote = ch;
    else if (ch === "(") depth += 1;
    else if (ch === ")") {
      depth -= 1;
      if (depth === 0) return source.slice(openParen, i + 1);
    }
  }
  return source.slice(openParen);
}

function normalizePath(raw) {
  let path = raw;
  for (const [name, value] of Object.entries(PATH_CONSTANTS)) path = path.replaceAll(name, value);
  // Any interpolated segment matches one path segment server-side.
  path = path.replace(/\$\{[^}]*\}/g, "{p}");
  return path;
}

function verbOf(options) {
  const literal = options.match(/method:\s*"(\w+)"/);
  if (literal) return literal[1].toUpperCase();
  if (/method\s*[:\]]/.test(options)) return "ANY"; // conditional method -- check path only
  return /\bbody\s*[:,}]/.test(options) ? "POST" : "GET";
}

export function collectCliCalls(cliRoot) {
  const calls = new Map(); // "VERB path" -> [files]
  for (const file of walk(join(cliRoot, "src"), (p) => p.endsWith(".ts"))) {
    const source = readFileSync(file, "utf8");
    // The type argument may nest one level (`blocksRequest<Record<string, unknown>>(`); a
    // flat `<[^>]*>` stopped at the inner `>` and silently skipped every such call.
    const re = /blocksRequest(?:<(?:[^<>]|<[^<>]*>)*>)?\(\s*(`[^`]*`|"[^"]*")/g;
    let m;
    while ((m = re.exec(source))) {
      const path = normalizePath(m[1].slice(1, -1));
      if (!path.startsWith("/")) continue;
      const options = callText(source, source.indexOf("(", m.index));
      const key = `${verbOf(options)} ${path}`;
      if (!calls.has(key)) calls.set(key, []);
      calls.get(key).push(file.slice(cliRoot.length + 1).replaceAll("\\", "/"));
    }
    // Session-plumbing calls in lib/auth.ts use fetch(new URL(...)) directly.
    for (const raw of source.matchAll(/new URL\(\s*"(\/[a-z]+\/v4\/[^"]+)"/g)) {
      const key = `ANY ${normalizePath(raw[1])}`;
      if (!calls.has(key)) calls.set(key, []);
      calls.get(key).push(file.slice(cliRoot.length + 1).replaceAll("\\", "/"));
    }
  }
  return calls;
}

// ------------------------------------------------------------- server side --
/**
 * The action path an absolute template (`~/x` or `/x`) is served at inside an area, or null when
 * the area does not serve it: AreaRouteConvention rewrites only `~/api/Y` (to `~/api/<area>/Y`)
 * and leaves every other absolute template, such as `~/logic/SesEvents/Receive`, outside the area.
 */
function areaAbsolutePath(template) {
  const rooted = template.startsWith("~") ? template.slice(1) : template;
  return rooted.toLowerCase().startsWith("/api/") ? rooted.slice("/api/".length) : null;
}

/**
 * Route+verb pairs declared by the controllers under `<repoDir>/<controllersDir>`, or null when
 * that folder is not checked out. With `areaRouting`, absolute action templates follow
 * blocks-os-net-react's AreaRouteConvention (see areaAbsolutePath); without it they are joined to
 * the controller route like any other template, as for blocks-iam and blocks-release.
 */
export function collectServerRoutes(repoDir, controllersDir = "server", areaRouting = false) {
  const routes = []; // { verb, segments: ["Mail","Save"] }
  const controllersRoot = join(repoDir, controllersDir);
  if (!existsSync(controllersRoot)) return null;
  const isController = (p) => p.endsWith(".cs") && relative(repoDir, p).replaceAll("\\", "/").includes("/Controllers/");
  for (const file of walk(controllersRoot, isController, NOT_SERVED_DIRS)) {
    const source = readFileSync(file, "utf8");
    // Handles primary constructors ("class XController(IFoo foo) : ControllerBase") too.
    const cls = source.match(/class\s+(\w+?)(?:Controller)?\s*[(:]/);
    const routeAttr = source.match(/\[Route\("([^"]*)"\)\]/);
    if (!cls || !routeAttr) continue;
    const base = routeAttr[1].replace("[controller]", cls[1]);
    // Each [HttpX] attribute is tied to the next public method BY POSITION rather than by
    // one attributes-then-method regex: comments and arbitrary attributes may sit between
    // them (MailController has a commented-out [ProtectedEndPoint] mid-block), and one
    // action may declare several [HttpX] routes (Key/DeleteKeys is POST and DELETE).
    const methods = [...source.matchAll(/public\s+(?:async\s+)?[\w<>?,.[\] ]+?\s+(\w+)\s*\(/g)];
    for (const attr of source.matchAll(/\[Http(Get|Post|Put|Delete|Patch)(?:\("([^"]*)"\))?\]/g)) {
      const method = methods.find((candidate) => candidate.index > attr.index);
      if (!method) continue;
      const [, verb, template] = attr;
      let path = base.replace("[action]", method[1]);
      if (areaRouting && template && /^~?\//.test(template)) {
        path = areaAbsolutePath(template);
        if (path === null) continue;
      } else if (template) path = `${path}/${template}`;
      routes.push({ verb: verb.toUpperCase(), segments: path.split("/").filter(Boolean) });
    }
  }
  return routes;
}

export function matches(route, verb, segments) {
  if (verb !== "ANY" && route.verb !== verb) return false;
  if (route.segments.length !== segments.length) return false;
  return segments.every((segment, i) => {
    const server = route.segments[i];
    if (segment.startsWith("{") || server.startsWith("{")) return true;
    return server.toLowerCase() === segment.toLowerCase();
  });
}

// -------------------------------------------------------------------- main --
/**
 * Checks every CLI call under `<cliRoot>/src` against the service repos under `servicesRoot`.
 * Returns the lines to print and the exit code; reads files only.
 */
export function verifyEndpoints(cliRoot, servicesRoot) {
  const serverRoutes = {};
  const missingRepos = new Set(); // one entry per repo, however many of its areas are missing
  for (const [service, { repo, controllersDir, areaRouting }] of Object.entries(SERVICES)) {
    const routes = collectServerRoutes(join(servicesRoot, repo), controllersDir, areaRouting);
    if (routes === null) missingRepos.add(repo);
    else serverRoutes[service] = routes;
  }

  const failures = [];
  let checked = 0;
  let skipped = 0;
  for (const [key, files] of [...collectCliCalls(cliRoot)].sort()) {
    const [verb, path] = key.split(" ");
    const [, service, version, ...rest] = path.split("/");
    if (version !== "v4") continue;
    const routes = Object.hasOwn(serverRoutes, service) ? serverRoutes[service] : undefined;
    if (!routes) { skipped += 1; continue; }
    checked += 1;
    if (!routes.some((route) => matches(route, verb, rest))) {
      failures.push(`${verb} ${path}\n    called from: ${[...new Set(files)].join(", ")}`);
    }
  }

  const stdout = [];
  const stderr = [];
  if (missingRepos.size > 0) stdout.push(`skipped repos (not checked out): ${[...missingRepos].join(", ")}${skipped ? ` -- ${skipped} calls unverified` : ""}`);
  if (failures.length > 0) {
    stderr.push(`MISMATCH: ${failures.length} CLI call(s) have no matching controller route+verb:\n  ${failures.join("\n  ")}`);
    return { stdout, stderr, exitCode: 1 };
  }
  stdout.push(`ok: ${checked} CLI route+verb pairs match a controller route in the checked-out service repos`);
  return { stdout, stderr, exitCode: 0 };
}

function isMain() {
  try {
    return process.argv[1] !== undefined && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false; // argv[1] is not a file (some runners and loaders): imported, not run
  }
}

if (isMain()) {
  const cliRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
  const result = verifyEndpoints(cliRoot, join(cliRoot, "..", ".."));
  for (const line of result.stdout) console.log(line);
  for (const line of result.stderr) console.error(line);
  // exitCode rather than exit(): a piped stdout is flushed before the process ends.
  process.exitCode = result.exitCode;
}
