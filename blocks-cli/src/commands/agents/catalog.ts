import { booleanFlag, stringFlag } from "../../lib/args.js";
import { blocksRequest } from "../../lib/api.js";
import { writeOutput } from "../../lib/output.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

export async function agentsModelsList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>("/agents/v4/agents/models", {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey,
    query: {
      all_types: booleanFlag(flags, "all-types") || undefined,
      search_query: stringFlag(flags, "search") || undefined,
      tags: stringFlag(flags, "tag") || undefined
    }
  });
  writeOutput(result, flags);
}

export async function agentsGuardrailsList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>("/agents/v4/agents/guardrails", {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(result, flags);
}
