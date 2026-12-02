import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

import { SERVICES, collectServerRoutes, matches, verifyEndpoints } from "../scripts/verify-endpoints.mjs";

// Layout under fixtures/verify-endpoints: `cli` and `cli-mismatch` are CLI roots (their `src/*.ts`
// hold blocksRequest calls); `services` holds the sibling repos, including a retired `blocks-os`.
const fixtures = resolve(import.meta.dirname, "fixtures", "verify-endpoints");
const services = join(fixtures, "services");
const netReact = join(services, "blocks-os-net-react");

function routesOf(service, servicesRoot = services) {
  const { repo, controllersDir, areaRouting } = SERVICES[service];
  return collectServerRoutes(join(servicesRoot, repo), controllersDir, areaRouting);
}

function serves(service, verb, path) {
  return routesOf(service).some((route) => matches(route, verb, path.split("/").filter(Boolean)));
}

test("os, data, logic, localization and monitor map to their blocks-os-net-react area folders; iam and release keep their repos", () => {
  for (const [service, folder] of [["os", "Os"], ["data", "Data"], ["logic", "Logic"], ["localization", "Localization"], ["monitor", "Monitor"]]) {
    assert.deepEqual(SERVICES[service], {
      repo: "blocks-os-net-react",
      controllersDir: `server/src/Hosts/Api/Controllers/${folder}`,
      areaRouting: true
    });
  }
  assert.deepEqual(SERVICES.iam, { repo: "blocks-iam", controllersDir: "server" });
  assert.deepEqual(SERVICES.release, { repo: "blocks-release", controllersDir: "server" });
  // C5: no service reads a retired repo.
  const repos = new Set(Object.values(SERVICES).map(({ repo }) => repo));
  for (const retired of ["blocks-os", "blocks-data", "blocks-logic", "blocks-monitor", "blocks-localization"]) {
    assert.equal(repos.has(retired), false, retired);
  }
});

test("a route is served only by the area whose folder declares it (examples 1 and 2, H2, C1)", () => {
  assert.equal(serves("os", "POST", "Mail/Save"), true);
  assert.equal(serves("os", "POST", "Mail/Send"), true);
  assert.equal(serves("logic", "POST", "Mail/Send"), false);
  assert.equal(serves("logic", "GET", "Workflow/GetAll"), true);
  assert.equal(serves("os", "GET", "Workflow/GetAll"), false);
});

test("an absolute ~/api/ template is area-relative; any other absolute template is in no area (examples 4 and 5, H6, C2)", () => {
  assert.equal(serves("data", "GET", "Health/Ping"), true);
  assert.equal(serves("data", "GET", "Health/Ping/Health/Ping"), false);
  assert.equal(serves("monitor", "GET", "Monitor/reports"), true);
  for (const service of ["os", "data", "logic", "localization", "monitor"]) {
    assert.equal(
      routesOf(service).some((route) => route.segments.join("/").toLowerCase().includes("sesevents/receive")),
      false,
      service
    );
  }
});

test("area subfolders are walked (H3)", () => {
  assert.equal(serves("data", "GET", "files/GetFile/{p}"), true);
});

test("controllers under tests, import, bin or obj are ignored (example 6, C3)", () => {
  const all = collectServerRoutes(netReact, ".", true).map((route) => route.segments.join("/"));
  assert.ok(all.includes("Mail/Save"));
  assert.equal(all.some((path) => /^(Fake|Hidden|Legacy|Stale)\//.test(path)), false, all.join(", "));
  assert.equal(serves("os", "GET", "Hidden/Get"), false);
});

test("iam and release keep today's route building (H7)", () => {
  const iam = routesOf("iam").map((route) => `${route.verb} ${route.segments.join("/")}`);
  // Without area routing an absolute template is still joined to the controller route, as before.
  assert.deepEqual(iam.sort(), ["GET iam/Absolute/~/iam/v4/absolute", "GET iam/GetUsers"]);
  assert.deepEqual(routesOf("release").map((route) => `${route.verb} ${route.segments.join("/")}`), ["GET Build/repos-list"]);
});

test("a missing folder returns null", () => {
  assert.equal(collectServerRoutes(join(services, "blocks-missing"), "server"), null);
});

test("every CLI call matching its area passes with the existing ok line (H1-H5, H7, H8)", () => {
  assert.deepEqual(verifyEndpoints(join(fixtures, "cli"), services), {
    stdout: ["ok: 7 CLI route+verb pairs match a controller route in the checked-out service repos"],
    stderr: [],
    exitCode: 0
  });
});

test("calls no controller in their area serves are reported in the existing MISMATCH format (examples 2, 5, 6, C1-C3, C5, C6)", () => {
  const result = verifyEndpoints(join(fixtures, "cli-mismatch"), services);
  assert.equal(result.exitCode, 1);
  assert.deepEqual(result.stdout, []);
  assert.deepEqual(result.stderr, [
    [
      "MISMATCH: 7 CLI call(s) have no matching controller route+verb:",
      "  GET /os/v4/Fake/Get",
      "    called from: src/calls.ts",
      "  GET /os/v4/Hidden/Get",
      "    called from: src/calls.ts",
      "  GET /os/v4/Legacy/Get",
      "    called from: src/calls.ts",
      "  GET /os/v4/Retired/Ping",
      "    called from: src/calls.ts",
      "  GET /os/v4/Stale/Get",
      "    called from: src/calls.ts",
      "  POST /logic/v4/Mail/Send",
      "    called from: src/calls.ts",
      "  POST /logic/v4/SesEvents/Receive",
      "    called from: src/calls.ts"
    ].join("\n")
  ]);
});

test("without blocks-os-net-react the repo is reported once and iam and release are still checked (example 3, C4)", () => {
  const root = mkdtempSync(join(tmpdir(), "blocks-verify-endpoints-"));
  try {
    for (const repo of ["blocks-iam", "blocks-release"]) cpSync(join(services, repo), join(root, repo), { recursive: true });
    assert.deepEqual(verifyEndpoints(join(fixtures, "cli"), root), {
      stdout: [
        "skipped repos (not checked out): blocks-os-net-react -- 5 calls unverified",
        "ok: 2 CLI route+verb pairs match a controller route in the checked-out service repos"
      ],
      stderr: [],
      exitCode: 0
    });
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("the sweep imports only read-only fs, path and url APIs: no network or file writes (C8)", () => {
  const source = readFileSync(resolve(import.meta.dirname, "..", "scripts", "verify-endpoints.mjs"), "utf8");
  const imports = [...source.matchAll(/^import .+ from "([^"]+)";$/gm)].map((m) => m[0]);
  assert.deepEqual(imports, [
    'import { readFileSync, readdirSync, existsSync, realpathSync } from "node:fs";',
    'import { dirname, join, relative } from "node:path";',
    'import { fileURLToPath } from "node:url";'
  ]);
  assert.equal(/\bimport\(|\brequire\(/.test(source), false);
});
