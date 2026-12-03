import { booleanFlag, stringFlag } from "../../../lib/args.js";
import { blocksRequest } from "../../../lib/api.js";
import { confirmMutation } from "../../../lib/confirm.js";
import { isRecord } from "../../../lib/data-response.js";
import { writeOutput } from "../../../lib/output.js";
import { requestContext } from "../../../lib/request-context.js";
import { isInteractive } from "../../../lib/prompt.js";
import { parseCommand, selectedProject } from "../../../lib/workspace.js";

export async function mailConfigDelete(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/os/v4/Mail/Delete", query: { ConfigurationId: id } }, flags);
    return;
  }

  const projectKey = await selectedProject(flags);
  // The server deletes regardless of the templates that still name the configuration, so the
  // count only informs: a failed read leaves the prompt and the delete exactly as before. Without
  // --yes and without a terminal the confirmation refuses anyway, so the read is skipped there.
  const willConfirm = booleanFlag(flags, "yes") || isInteractive();
  const templateCount = willConfirm ? await readTemplateCount(flags, id, projectKey) : undefined;
  const stillNamed = templateCount ? ` ${templateCount} template(s) still name it.` : "";

  await confirmMutation(flags, `Delete mail configuration '${id}'.${stillNamed}`);
  const result = await blocksRequest<unknown>("/os/v4/Mail/Delete", {
    impersonatedProjectAuth: true,
    method: "DELETE",
    ...requestContext(flags),
    projectTenantId: projectKey,
    query: { ConfigurationId: id }
  });
  writeOutput(templateCount === undefined ? result : withTemplateCount(result, templateCount), flags);
}

/** GET Mail/GetConfigurationUsage (as `mail config usage`); any failure reads as "unknown". */
async function readTemplateCount(flags: Record<string, string | boolean>, id: string, projectKey: string): Promise<number | undefined> {
  try {
    const usage = await blocksRequest<{ templateCount?: unknown }>("/os/v4/Mail/GetConfigurationUsage", {
      impersonatedProjectAuth: true,
      ...requestContext(flags),
      projectTenantId: projectKey,
      query: { ConfigurationId: id }
    });
    return typeof usage?.templateCount === "number" ? usage.templateCount : undefined;
  } catch {
    return undefined;
  }
}

function withTemplateCount(result: unknown, templateCount: number): unknown {
  return isRecord(result) ? { ...result, templateCount } : { result, templateCount };
}
