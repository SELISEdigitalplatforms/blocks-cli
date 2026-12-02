import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { isRecord } from "./data-response.js";
import { pathsFromWorkspace, readWorkspaceConfig } from "./workspace.js";

export type SchemaDocument = Record<string, unknown> & {
  fields?: Array<Record<string, unknown>>;
  itemId?: string;
  schemaName?: string;
};

export type PortablePolicy = Record<string, unknown> & {
  policyName?: string;
  schemaName?: string;
};

const SYSTEM_FIELDS = new Set([
  "ItemId",
  "CreatedDate",
  "CreatedBy",
  "LastUpdatedDate",
  "LastUpdatedBy",
  "Language",
  "OrganizationId",
  "Tags"
]);

// Non-portable schema-level metadata: server id, project identifiers, generated
// GraphQL operation names, access-policy metadata, and reference/count summaries.
const SCHEMA_DENY_KEYS = new Set([
  "id",
  "projectKey",
  "projectShortKey",
  "projectSchemaName",
  "querySchema",
  "mutationSchemas",
  "readAccessLevel",
  "writeAccessLevel",
  "editAccessLevel",
  "deleteAccessLevel",
  "readPolicies",
  "writePolicies",
  "editPolicies",
  "deletePolicies",
  "schemaReferences",
  "totalSchemaReferences",
  "totalReadPolicies",
  "totalWritePolicies",
  "totalEditPolicies",
  "totalDeletePolicies"
]);

// Non-portable per-field metadata: access-policy levels and policy/validation counts.
const FIELD_DENY_KEYS = new Set([
  "readAccessLevel",
  "writeAccessLevel",
  "editAccessLevel",
  "deleteAccessLevel",
  "totalReadPolicies",
  "totalWritePolicies",
  "totalEditPolicies",
  "totalDeletePolicies",
  "totalValidationRules"
]);

function omit(record: Record<string, unknown>, deny: Set<string>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (!deny.has(key)) result[key] = value;
  }
  return result;
}

function portableField(field: Record<string, unknown>): Record<string, unknown> {
  const stripped = omit(field, FIELD_DENY_KEYS);
  if (Array.isArray(stripped.fields)) {
    stripped.fields = stripped.fields.filter(isRecord).map(portableField);
  }
  return stripped;
}

/** Strips API ids, project identifiers, and access/count metadata so a pulled schema is portable and re-pushable. */
export function toPortableSchema(raw: Record<string, unknown>): SchemaDocument {
  const schema = omit(raw, SCHEMA_DENY_KEYS);
  if (Array.isArray(schema.fields)) {
    schema.fields = schema.fields
      .filter(isRecord)
      .filter((field) => !(typeof field.name === "string" && SYSTEM_FIELDS.has(field.name)))
      .map(portableField);
  }
  return schema as SchemaDocument;
}

/**
 * Maps a `DataAccessPolicyResponse` API item onto the CLI's portable rules format.
 * The read API exposes the target schema as `entityName`, while the create/update
 * request DTOs expect `schemaName` -- field names are mapped explicitly rather than
 * spreading the response, and the source project's `itemId`/`schemaId` are dropped
 * since they are meaningless in a different destination project.
 *
 * `entityName` has been observed coming back as an empty string against a live
 * project (the backend appears not to populate it), so `fallbackSchemaName` --
 * the name the policy was queried by -- is used whenever the response doesn't
 * supply a usable one.
 */
export function toPortablePolicy(raw: Record<string, unknown>, fallbackSchemaName?: string): PortablePolicy {
  const entityName = typeof raw.entityName === "string" && raw.entityName ? raw.entityName : undefined;
  const rawSchemaName = typeof raw.schemaName === "string" && raw.schemaName ? raw.schemaName : undefined;
  const policy: PortablePolicy = {
    schemaName: entityName ?? rawSchemaName ?? fallbackSchemaName ?? "",
    policyName: String(raw.policyName ?? "")
  };
  if (typeof raw.policyDescription === "string") policy.policyDescription = raw.policyDescription;
  if (raw.policyType !== undefined) policy.policyType = raw.policyType;
  if (raw.operation !== undefined) policy.operation = raw.operation;
  if (Array.isArray(raw.fieldNames)) policy.fieldNames = raw.fieldNames;
  if (raw.ruleGroup !== undefined) policy.ruleGroup = raw.ruleGroup;
  if (typeof raw.priority === "number") policy.priority = raw.priority;
  if (typeof raw.isAllowPolicy === "boolean") policy.isAllowPolicy = raw.isAllowPolicy;
  return policy;
}

export async function readSchemaFiles(): Promise<Array<{ file: string; schema: SchemaDocument }>> {
  const workspace = await readWorkspaceConfig();
  const { schemas } = pathsFromWorkspace(workspace);
  const files = await readdir(schemas).catch((error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return [];
    throw error;
  });
  const result: Array<{ file: string; schema: SchemaDocument }> = [];

  for (const file of files.filter((item) => item.endsWith(".json"))) {
    const fullPath = join(schemas, file);
    result.push({
      file: fullPath,
      schema: JSON.parse(await readFile(fullPath, "utf8")) as SchemaDocument
    });
  }

  return result;
}

export async function writeSchemaFile(schema: SchemaDocument): Promise<string> {
  const workspace = await readWorkspaceConfig();
  const { schemas } = pathsFromWorkspace(workspace);
  await mkdir(schemas, { recursive: true });
  const name = String(schema.schemaName ?? schema.name ?? schema.itemId ?? "schema");
  const path = join(schemas, `${name}.json`);
  await writeFile(path, `${JSON.stringify(schema, null, 2)}\n`);
  return path;
}

export async function readRulesFile(): Promise<Record<string, unknown>> {
  const workspace = await readWorkspaceConfig();
  const { rules } = pathsFromWorkspace(workspace);
  return JSON.parse(await readFile(rules, "utf8")) as Record<string, unknown>;
}

export async function writeRulesFile(data: unknown): Promise<string> {
  const workspace = await readWorkspaceConfig();
  const { rules } = pathsFromWorkspace(workspace);
  await mkdir(dirname(rules), { recursive: true });
  await writeFile(rules, `${JSON.stringify(data, null, 2)}\n`);
  return rules;
}

/**
 * The Data Gateway's scalar field types (GraphQlTypeHelper.IsScalar), matched
 * case-sensitively by the server. Anything else must name another schema, so a
 * miscased scalar ("string", "GeoJSON") is rejected as Field_Type_Is_Not_Valid.
 */
const SCALAR_FIELD_TYPES = ["String", "Int", "Float", "Boolean", "DateTime", "ID", "GeoJson"];

export function miscasedScalarType(type: unknown): string | undefined {
  if (typeof type !== "string") return undefined;
  const match = SCALAR_FIELD_TYPES.find((scalar) => scalar.toLowerCase() === type.toLowerCase());
  return match && match !== type ? match : undefined;
}

export function validateSchemas(schemas: Array<{ file: string; schema: SchemaDocument }>): string[] {
  const errors: string[] = [];

  for (const { file, schema } of schemas) {
    if (!schema.schemaName || typeof schema.schemaName !== "string") {
      errors.push(`${file}: missing string schemaName`);
    }

    if (!Array.isArray(schema.fields)) continue;

    for (const field of schema.fields) {
      const name = field.name;
      if (typeof name === "string" && SYSTEM_FIELDS.has(name)) {
        errors.push(`${file}: field '${name}' is platform-managed and must not be defined`);
      }
      const scalar = miscasedScalarType(field.type);
      if (scalar) {
        errors.push(`${file}: field '${String(name)}' has type '${String(field.type)}'; field types are case-sensitive -- use '${scalar}'`);
      }
    }
  }

  return errors;
}

// FileVerificationStatus in blocks-data. The API sends the ordinal.
const VERIFICATION_STATUSES = ["Unverified", "Quarantined", "Verified", "Rejected"];

/** Names an upload's verification status, whether the API sent the ordinal or the name. */
export function verificationStatusName(value: unknown): string | undefined {
  if (typeof value === "number") return VERIFICATION_STATUSES[value];
  return typeof value === "string" ? value : undefined;
}

// ConfigureSchemaSecurityRequest enums in blocks-data, sent as ordinals.
const SECURITY_OPERATIONS = ["READ", "WRITE", "EDIT", "DELETE"];
const SECURITY_POLICY_TYPES = ["RLS", "CLS"];
const SECURITY_ACCESS_LEVELS = ["Inherited", "User", "Public", "Custom"];

const isIndex = (value: unknown, length: number): boolean =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < length;

/**
 * Checks the `security` entries of a rules document before anything is sent.
 *
 * Each entry targets a schema by `schemaName` (resolved in the destination project,
 * like policies -- which lets one `data sync` create a schema and lock it down) or by
 * a raw `schemaId`. Operation ALL (4) is rejected: the service's ConfigureSchemaAccess
 * silently does nothing for it, so it would report success while changing nothing.
 */
export function validateSecurityEntries(rules: Record<string, unknown>): string[] {
  if (rules.security === undefined) return [];
  if (!Array.isArray(rules.security)) return ["rules file: 'security' must be an array"];

  const errors: string[] = [];
  rules.security.forEach((entry: unknown, index: number) => {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      errors.push(`security[${index}]: must be an object`);
      return;
    }
    const item = entry as Record<string, unknown>;
    const label = typeof item.schemaName === "string" && item.schemaName
      ? `security[${index}] (${item.schemaName})`
      : `security[${index}]`;
    const hasName = typeof item.schemaName === "string" && item.schemaName.length > 0;
    const hasId = typeof item.schemaId === "string" && item.schemaId.length > 0;
    if (!hasName && !hasId) errors.push(`${label}: set schemaName (or a schemaId from this project)`);
    if (item.operation === 4) {
      errors.push(`${label}: operation 4 (ALL) is ignored by the service; add one entry per operation (0 READ, 1 WRITE, 2 EDIT, 3 DELETE)`);
    } else if (!isIndex(item.operation, SECURITY_OPERATIONS.length)) {
      errors.push(`${label}: operation must be 0 READ, 1 WRITE, 2 EDIT or 3 DELETE`);
    }
    if (!isIndex(item.policyType, SECURITY_POLICY_TYPES.length)) {
      errors.push(`${label}: policyType must be 0 (RLS, row-level) or 1 (CLS, column-level)`);
    }
    if (!isIndex(item.accessLevel, SECURITY_ACCESS_LEVELS.length)) {
      errors.push(`${label}: accessLevel must be 0 Inherited, 1 User, 2 Public or 3 Custom`);
    }
    if (item.fieldNames !== undefined
      && !(Array.isArray(item.fieldNames) && item.fieldNames.every((name) => typeof name === "string" && name))) {
      errors.push(`${label}: fieldNames must be an array of field names`);
    } else if (item.policyType === 1 && !(Array.isArray(item.fieldNames) && item.fieldNames.length)) {
      errors.push(`${label}: column-level (policyType 1) entries need fieldNames`);
    }
  });
  return errors;
}

/** PolicyOperator in Genesis (`ServiceEnums.cs`): 0-14 by declaration order, then the two lookups. */
const POLICY_OPERATORS = [
  "EQUAL",
  "NOT_EQUAL",
  "GREATER_THAN",
  "GREATER_THAN_OR_EQUAL",
  "LESS_THAN",
  "LESS_THAN_OR_EQUAL",
  "CONTAIN",
  "NOT_CONTAIN",
  "IN",
  "NOT_IN",
  "START_WITH",
  "END_WITH",
  "IS_NULL",
  "IS_NOT_NULL",
  "REGEX",
  "EXISTS_IN",
  "NOT_EXISTS_IN"
];
const LOOKUP_OPERATORS = new Set(["EXISTS_IN", "NOT_EXISTS_IN"]);

/** Names a rule's operator, whether the file holds the name (any case) or the integer; undefined when unknown. */
function policyOperatorName(operator: unknown): string | undefined {
  if (typeof operator === "number") {
    return Number.isInteger(operator) ? POLICY_OPERATORS[operator] : undefined;
  }
  if (typeof operator !== "string") return undefined;
  const trimmed = operator.trim();
  if (/^\d+$/.test(trimmed)) return POLICY_OPERATORS[Number(trimmed)];
  const upper = trimmed.toUpperCase();
  return POLICY_OPERATORS.includes(upper) ? upper : undefined;
}

const isNonEmptyString = (value: unknown): value is string => typeof value === "string" && value.trim().length > 0;

/**
 * Shape-checks the cross-schema lookup rules in a policy's ruleGroup tree (rules, then
 * nestedGroups recursively), collecting problems into `errors`. Returns whether the tree
 * holds an EXISTS_IN/NOT_EXISTS_IN rule. A rule without an operator is left alone: the
 * server reads it as EQUAL. Server-side checks (target and field fit, system
 * schemas, WHERE limits) stay with the server; a reference's `filter` is not walked.
 */
function checkPolicyRuleGroup(group: unknown, label: string, errors: string[]): boolean {
  if (!isRecord(group)) return false;
  let hasLookup = false;

  for (const rule of Array.isArray(group.rules) ? group.rules : []) {
    if (!isRecord(rule) || rule.operator === undefined) continue;
    const operator = policyOperatorName(rule.operator);
    if (!operator) {
      errors.push(`${label}: unknown operator '${String(rule.operator)}'`);
      continue;
    }
    if (!LOOKUP_OPERATORS.has(operator)) continue;

    hasLookup = true;
    const reference = isRecord(rule.reference) ? rule.reference : undefined;
    if (!isNonEmptyString(reference?.schemaName)) {
      errors.push(`${label}: ${operator} needs reference.schemaName`);
    }
    if (reference && reference.fieldName !== undefined && !isNonEmptyString(reference.fieldName)) {
      errors.push(`${label}: ${operator} reference.fieldName must be a non-empty field name when set`);
    }
  }

  for (const nested of Array.isArray(group.nestedGroups) ? group.nestedGroups : []) {
    if (checkPolicyRuleGroup(nested, label, errors)) hasLookup = true;
  }
  return hasLookup;
}

/**
 * Checks the `policies` of a rules document before anything is sent: every operator is
 * a known PolicyOperator, each EXISTS_IN/NOT_EXISTS_IN rule names its target schema, and
 * no deny policy (`isAllowPolicy: false`) uses a lookup rule -- the service refuses that,
 * and a refusal mid-deploy would leave the security entries already written.
 */
export function validatePolicyRules(rules: Record<string, unknown>): string[] {
  if (!Array.isArray(rules.policies)) return [];

  const errors: string[] = [];
  rules.policies.forEach((policy: unknown, index: number) => {
    if (!isRecord(policy)) return;
    const label = isNonEmptyString(policy.policyName) ? `policy '${policy.policyName}'` : `policies[${index}]`;
    const hasLookup = checkPolicyRuleGroup(policy.ruleGroup, label, errors);
    if (hasLookup && policy.isAllowPolicy === false) {
      errors.push(`${label}: EXISTS_IN/NOT_EXISTS_IN cannot be used in a deny policy`);
    }
  });
  return errors;
}
