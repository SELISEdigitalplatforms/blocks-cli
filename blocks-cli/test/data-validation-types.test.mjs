import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

// `data validation save` with the seven validation types Genesis appended and the rule
// evaluation version. Every case is a --dry-run with no project selected, so nothing
// leaves the process: the assertions are on the exact request the command would send.

const repoRoot = resolve(import.meta.dirname, "..");
const bin = join(repoRoot, "bin", "run.js");

/**
 * `ValidationType` in blocks-genesis-net `src/Genesis/Entities/Data/ServiceEnums.cs`
 * @ 70d21c6ab7b0e46ac98d71783ccb4347c9ac62ab, in declaration order (the API binds the
 * integer, so the order is the contract). Appended members are never renumbered.
 */
const GENESIS_VALIDATION_TYPES = [
  "NotEmpty", "Regex", "MinLength", "MaxLength", "LengthRange",
  "Equal", "NotEqual", "GreaterThan", "LessThan", "GreaterThanOrEqual", "LessThanOrEqual", "Range",
  "Reference", "In", "NotIn", "MinItems", "MaxItems", "UniqueItems", "NotExistsIn"
];

async function makeWorkspace() {
  const base = await mkdtemp(join(tmpdir(), "blocks-validation-types-"));
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(cwd, { recursive: true });
  await mkdir(configDir, { recursive: true });
  return { cwd, configDir };
}

const workspace = await makeWorkspace();

function save(...args) {
  const result = spawnSync(process.execPath, [
    bin, "data", "validation", "save", "--schema-id", "schema-1", "--field-name", "Field",
    ...args, "--dry-run", "--json"
  ], {
    cwd: workspace.cwd,
    encoding: "utf8",
    env: { ...process.env, BLOCKS_CONFIG_DIR: workspace.configDir, BLOCKS_NO_UPDATE_CHECK: "1", BLOCKS_SECRET_STORE: "file" },
    timeout: 20_000
  });
  return result;
}

function sentRules(...args) {
  const result = save(...args);
  assert.equal(result.status, 0, result.stderr);
  const output = JSON.parse(result.stdout);
  assert.equal(output.dryRun, true);
  return output.request.validations;
}

function failure(...args) {
  const result = save(...args);
  assert.equal(result.status, 1, result.stdout);
  assert.equal(result.stdout, "", "nothing is previewed or sent");
  return JSON.parse(result.stderr);
}

test("--type names map to Genesis ValidationType order 0-18, by name and by number", () => {
  GENESIS_VALIDATION_TYPES.forEach((name, number) => {
    const valueArgs = ["NotEmpty", "UniqueItems"].includes(name) ? []
      : ["LengthRange", "Range"].includes(name) ? ["--value", "1", "--secondary-value", "2"]
        : ["--value", "1"];
    assert.equal(sentRules("--type", name, ...valueArgs)[0].type, number, name);
    assert.equal(sentRules("--type", String(number), ...valueArgs)[0].type, number, String(number));
  });
  // Separators and case are ignored, as for the original twelve.
  assert.equal(sentRules("--type", "Not_Exists-In", "--value", "Department")[0].type, 18);
});

test("C1: --type 19 or an unknown name fails with invalid_validation_type listing all 19 names", () => {
  for (const raw of ["19", "100", "lookup"]) {
    const error = failure("--type", raw, "--value", "x");
    assert.equal(error.code, "invalid_validation_type");
    for (const name of GENESIS_VALIDATION_TYPES) assert.match(error.nextStep, new RegExp(`\\b${name.toLowerCase()}\\b`));
    assert.match(error.nextStep, /0-18/);
  }
});

test("H1/H7: --type reference sends type 12 with the target schema name, at evaluationVersion 3", () => {
  assert.deepEqual(sentRules("--type", "reference", "--value", "Department"), [
    { evaluationVersion: 3, isActive: true, type: 12, value: "Department" }
  ]);
});

test("H2: --type notexistsin sends type 18 with both values as strings", () => {
  assert.deepEqual(sentRules("--type", "notexistsin", "--value", "Blocklist", "--secondary-value", "42"), [
    { evaluationVersion: 3, isActive: true, secondaryValue: "42", type: 18, value: "Blocklist" }
  ]);
});

test("H3: --type in / notin send a JSON array of the trimmed comma-separated items", () => {
  assert.deepEqual(sentRules("--type", "in", "--value", "Gold, Silver"), [
    { evaluationVersion: 3, isActive: true, type: 13, value: ["Gold", "Silver"] }
  ]);
  // D2: members stay strings, and empty members are dropped.
  assert.deepEqual(sentRules("--type", "notin", "--value", " 1 ,, 2 ")[0].value, ["1", "2"]);
  assert.equal(sentRules("--type", "notin", "--value", "x")[0].type, 14);
});

test("H4: --type minitems / maxitems send a numeric item count", () => {
  assert.deepEqual(sentRules("--type", "minitems", "--value", "0"), [
    { evaluationVersion: 3, isActive: true, type: 15, value: 0 }
  ]);
  assert.deepEqual(sentRules("--type", "maxitems", "--value", "5")[0].value, 5);
  assert.equal(sentRules("--type", "maxitems", "--value", "5")[0].type, 16);
});

test("H5: --type uniqueitems sends type 17 with no value", () => {
  assert.deepEqual(sentRules("--type", "uniqueitems"), [{ evaluationVersion: 3, isActive: true, type: 17 }]);
});

test("H8: --evaluation-version 0-3 is sent as given", () => {
  for (const version of [0, 1, 2, 3]) {
    assert.deepEqual(sentRules("--type", "notempty", "--evaluation-version", String(version)), [
      { evaluationVersion: version, isActive: true, type: 0 }
    ]);
  }
});

test("C2: rules from --body are sent unchanged, with no evaluationVersion added", () => {
  const validations = [
    { type: 0 },
    { type: 12, value: "Department", when: { rules: [{ leftOperand: "Kind", operator: "EQUAL", staticValue: "A" }] } },
    { evaluationVersion: 1, targetFilter: { rules: [] }, type: 13, value: [1, 2] }
  ];
  assert.deepEqual(sentRules("--body", JSON.stringify({ validations })), validations);
});

test("C2: --evaluation-version together with a --body validations array is a conflict", () => {
  const error = failure("--evaluation-version", "3", "--body", JSON.stringify({ validations: [{ type: 0 }] }));
  assert.equal(error.code, "validation_rules_conflict");
});

test("C4: value-taking new types without --value, or in/notin with no items, fail with missing_validation_value", () => {
  for (const type of ["reference", "notexistsin", "in", "notin", "minitems", "maxitems"]) {
    assert.equal(failure("--type", type).code, "missing_validation_value", type);
  }
  assert.equal(failure("--type", "in", "--value", " , ").code, "missing_validation_value");
  assert.match(failure("--type", "reference").nextStep, /target schema name/);
  // Blank names and counts are missing, and lookup names are sent trimmed.
  assert.equal(failure("--type", "reference", "--value", "  ").code, "missing_validation_value");
  assert.equal(failure("--type", "minitems", "--value", "  ").code, "missing_validation_value");
  assert.deepEqual(sentRules("--type", "reference", "--value", " Department ", "--secondary-value", " Code ")[0],
    { evaluationVersion: 3, isActive: true, secondaryValue: "Code", type: 12, value: "Department" });
});

test("C5: minitems / maxitems refuse a non-integer or negative count with invalid_validation_value", () => {
  for (const value of ["-1", "1.5", "two", "1e3", "2147483648"]) {
    assert.equal(failure("--type", "minitems", "--value", value).code, "invalid_validation_value", value);
    assert.equal(failure("--type", "maxitems", "--value", value).code, "invalid_validation_value", value);
  }
});

test("C6: --type uniqueitems with a --value fails with unexpected_validation_value", () => {
  assert.equal(failure("--type", "uniqueitems", "--value", "1").code, "unexpected_validation_value");
  // A bare --value is refused too, not silently dropped.
  assert.equal(failure("--type", "uniqueitems", "--value").code, "unexpected_validation_value");
});

test("C7: --evaluation-version other than 0-3 fails with invalid_evaluation_version", () => {
  for (const value of ["4", "-1", "1.0", "three", "03"]) {
    assert.equal(failure("--type", "notempty", "--evaluation-version", value).code, "invalid_evaluation_version", value);
  }
  // Also without --type, so a mistyped version never passes silently.
  assert.equal(failure("--evaluation-version", "9").code, "invalid_evaluation_version");
  const bare = failure("--type", "notempty", "--evaluation-version");
  assert.equal(bare.code, "invalid_evaluation_version");
  assert.match(bare.message, /needs a value/);
});

test("C10: types 0-11 send the same type, value and secondaryValue as before, plus evaluationVersion 3", () => {
  assert.deepEqual(sentRules("--type", "regex", "--value", "^[0-9]+$", "--error-message", "Digits only"), [
    { errorMessage: "Digits only", evaluationVersion: 3, isActive: true, type: 1, value: "^[0-9]+$" }
  ]);
  assert.deepEqual(sentRules("--type", "range", "--value", "1", "--secondary-value", "10"), [
    { evaluationVersion: 3, isActive: true, secondaryValue: 10, type: 11, value: 1 }
  ]);
  // Equal keeps a numeric-looking value as text, as before.
  assert.equal(sentRules("--type", "equal", "--value", "5")[0].value, "5");
  assert.deepEqual(sentRules("--type", "notempty", "--is-active", "false"), [
    { evaluationVersion: 3, isActive: false, type: 0 }
  ]);
});

test("H11/C12: help lists all 19 type names, the value rules and --evaluation-version with its default", () => {
  const result = spawnSync(process.execPath, [bin, "help", "data", "validation", "save"], {
    cwd: workspace.cwd,
    encoding: "utf8",
    env: { ...process.env, BLOCKS_CONFIG_DIR: workspace.configDir, BLOCKS_NO_UPDATE_CHECK: "1" },
    timeout: 20_000
  });
  assert.equal(result.status, 0, result.stderr);
  for (const name of GENESIS_VALIDATION_TYPES) assert.match(result.stdout, new RegExp(`\\b${name.toLowerCase()}\\b`), name);
  assert.match(result.stdout, /\[--evaluation-version\]/);
  assert.match(result.stdout, /--evaluation-version 0\|1\|2\|3/);
  assert.match(result.stdout, /defaults to 3/);
  assert.match(result.stdout, /uniqueitems take no --value/);
  assert.match(result.stdout, /comma-separated --value/);
  assert.match(result.stdout, /whole number of 0 or more/);
  // English-only ASCII text, like the rest of the help.
  assert.match(result.stdout, /^[\x20-\x7e\n]*$/);
});
