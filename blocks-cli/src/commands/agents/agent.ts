import { booleanFlag, integerFlag, optionalBooleanFlag, stringFlag, zeroBasedPage } from "../../lib/args.js";
import { agentOf, checkAgentsResult, clearable } from "../../lib/agents.js";
import { blocksRequest } from "../../lib/api.js";
import { confirmMutation } from "../../lib/confirm.js";
import { compact, jsonBodyFlag, listFlag } from "../../lib/json-flag.js";
import { carryCurrent } from "../../lib/merge-current.js";
import { writeOutput } from "../../lib/output.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

type Flags = Record<string, string | boolean>;

function visibilityFlag(flags: Flags): string | undefined {
  const visibility = stringFlag(flags, "visibility") || undefined;
  if (visibility && visibility !== "public" && visibility !== "private") throw new Error("--visibility must be public or private");
  return visibility;
}

export async function agentsList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const pageSize = integerFlag(flags, "page-size", 20);
  if (pageSize < 1 || pageSize > 100) throw new Error("--page-size must be between 1 and 100");
  const projectKey = await selectedProject(flags);

  const result = await blocksRequest<unknown>("/agents/v4/agents/queries", {
    body: compact({
      is_archived: optionalBooleanFlag(flags, "archived"),
      is_disabled: optionalBooleanFlag(flags, "disabled"),
      limit: pageSize,
      offset: zeroBasedPage(flags) * pageSize,
      search: stringFlag(flags, "search") || undefined,
      tags: listFlag(flags, "tags")
    }),
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(result, flags);
}

export async function agentsGet(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const projectKey = await selectedProject(flags);

  const result = await blocksRequest<unknown>(`/agents/v4/agents/query/${encodeURIComponent(id)}`, {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(result, flags);
}

export async function agentsCreate(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const projectKey = await selectedProject(flags);
  const body: Record<string, unknown> = {
    // The server's default is true, which starts a background image job nobody asked for here.
    generateAvatarWithAI: false,
    ...(await jsonBodyFlag(flags)),
    ...compact({
      description: stringFlag(flags, "description") || undefined,
      generateAvatarWithAI: optionalBooleanFlag(flags, "generate-avatar"),
      name: stringFlag(flags, "name") || undefined,
      visibility: visibilityFlag(flags)
    }),
    project_key: projectKey
  };
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 3 || name.length > 100) throw new Error("--name is required and must be 3 to 100 characters");

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/agents/create", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Create agent '${name}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/agents/create", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

/**
 * `update-persona` assigns `tags` and `description` whatever the request holds, so an omitted one is
 * erased, and requires `name`. All three are read first and carried.
 */
export async function agentsUpdate(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const changes = {
    ...(await jsonBodyFlag(flags)),
    ...compact({
      description: stringFlag(flags, "description") || undefined,
      name: stringFlag(flags, "name") || undefined,
      tags: clearable(listFlag(flags, "tags")),
      visibility: visibilityFlag(flags)
    })
  };
  if (Object.keys(changes).length === 0) throw new Error("Nothing to update: pass --name, --description, --tags, --visibility, --body or --file.");

  const projectKey = await selectedProject(flags);
  const current = agentOf(await blocksRequest<unknown>(`/agents/v4/agents/query/${encodeURIComponent(id)}`, {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  }));
  const body = { ...carryCurrent(current, ["name", "tags", "description"]), ...changes, agent_id: id, project_key: projectKey };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/agents/update-persona", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Update agent '${String(current.name ?? id)}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/agents/update-persona", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

async function changeStatus(argv: string[], action: string, change: Record<string, boolean>): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const projectKey = await selectedProject(flags);
  const body = { agent_id: id, ...change, project_key: projectKey };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/agents/change-status", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `${action} agent '${id}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/agents/change-status", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsEnable(argv: string[]): Promise<void> {
  await changeStatus(argv, "Enable", { is_disabled: false });
}

export async function agentsDisable(argv: string[]): Promise<void> {
  await changeStatus(argv, "Disable", { is_disabled: true });
}

export async function agentsArchive(argv: string[]): Promise<void> {
  await changeStatus(argv, "Archive", { is_archived: true });
}

export async function agentsUnarchive(argv: string[]): Promise<void> {
  await changeStatus(argv, "Unarchive", { is_archived: false });
}

/** Publishing is a GET that writes, so it goes through the same gate as any other mutation. */
export async function agentsPublish(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: `/agents/v4/agents/publish-agents/${id}`, method: "GET" }, flags);
    return;
  }

  await confirmMutation(flags, `Publish agent '${id}'.`);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>(`/agents/v4/agents/publish-agents/${encodeURIComponent(id)}`, {
    impersonatedProjectAuth: true,
    method: "GET",
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsDelete(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: `/agents/v4/agents/delete/${id}`, method: "DELETE" }, flags);
    return;
  }

  await confirmMutation(flags, `Delete agent '${id}' for every user. It can be restored for 10 minutes, then it is gone.`);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>(`/agents/v4/agents/delete/${encodeURIComponent(id)}`, {
    impersonatedProjectAuth: true,
    method: "DELETE",
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsRestore(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: `/agents/v4/agents/${id}/restore`, method: "POST" }, flags);
    return;
  }

  await confirmMutation(flags, `Restore agent '${id}'.`);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>(`/agents/v4/agents/${encodeURIComponent(id)}/restore`, {
    impersonatedProjectAuth: true,
    method: "POST",
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}
