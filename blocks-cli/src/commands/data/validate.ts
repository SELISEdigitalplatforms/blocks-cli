import { readRulesFile, readSchemaFiles, validatePolicyRules, validateSchemas, validateSecurityEntries } from "../../lib/data-files.js";
import { writeOutput } from "../../lib/output.js";
import { parseCommand } from "../../lib/workspace.js";

/** Offline: checks the local schema files and rules.json shape; never calls the API. */
export async function dataValidate(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const schemas = await readSchemaFiles();
  const errors = validateSchemas(schemas);

  try {
    const rules = await readRulesFile();
    errors.push(...validateSecurityEntries(rules), ...validatePolicyRules(rules));
  } catch (error) {
    errors.push(`rules file: ${(error as Error).message}`);
  }

  const result = { ok: errors.length === 0, errors, schemaCount: schemas.length };
  writeOutput(result, flags);
  if (!result.ok) process.exitCode = 1;
}
