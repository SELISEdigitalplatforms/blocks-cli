import { booleanFlag, optionalIntegerFlag, stringFlag } from "../../lib/args.js";
import { checkAgentsResult, textOrFile } from "../../lib/agents.js";
import { blocksRequest } from "../../lib/api.js";
import { confirmMutation } from "../../lib/confirm.js";
import { writeOutput } from "../../lib/output.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

type Flags = Record<string, string | boolean>;
const SOUL_CHAR_LIMIT = 8000;

async function readSoul(id: string, flags: Flags, projectKey: string): Promise<{ content?: string; revision?: number | null }> {
  return blocksRequest(`/agents/v4/agents/soul/${encodeURIComponent(id)}`, {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
}

export async function agentsSoulGet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const projectKey = await selectedProject(flags);
  writeOutput(await readSoul(id, flags, projectKey), flags);
}

/** The save is compare-and-set: it carries the revision the edit is based on, and a stale one is a 409. */
async function saveSoul(id: string, content: string, message: string, flags: Flags): Promise<void> {
  const projectKey = await selectedProject(flags);
  const expected = optionalIntegerFlag(flags, "expected-revision") ?? (await readSoul(id, flags, projectKey)).revision ?? null;
  const body = { agentId: id, content, expectedRevision: expected };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/agents/update-soul", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, message);
  const result = await blocksRequest<unknown>("/agents/v4/agents/update-soul", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsSoulSet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const content = (await textOrFile(stringFlag(flags, "content"), stringFlag(flags, "content-file"), "content"))?.trim();
  if (!content) throw new Error("Provide the full text with --content-file <path.md> or --content. To remove it, use 'blocks agents soul clear'.");
  if (content.length > SOUL_CHAR_LIMIT) throw new Error(`The soul must be at most ${SOUL_CHAR_LIMIT} characters (this one has ${content.length}).`);
  await saveSoul(id, content, `Replace the soul of agent '${id}'.`, flags);
}

export async function agentsSoulClear(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  await saveSoul(id, "", `Remove the soul of agent '${id}'; it falls back to the platform default.`, flags);
}
