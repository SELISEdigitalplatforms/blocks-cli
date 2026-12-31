import { booleanFlag, integerFlag, stringFlag, zeroBasedPage } from "../../lib/args.js";
import { checkAgentsResult, textOrFile } from "../../lib/agents.js";
import { blocksRequest } from "../../lib/api.js";
import { confirmMutation } from "../../lib/confirm.js";
import { compact, jsonBodyFlag } from "../../lib/json-flag.js";
import { writeOutput } from "../../lib/output.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

type Flags = Record<string, string | boolean>;
const KB_TYPES = ["file", "link", "qa", "text"];

function pageSizeFlag(flags: Flags): number {
  const pageSize = integerFlag(flags, "page-size", 20);
  if (pageSize < 1 || pageSize > 100) throw new Error("--page-size must be between 1 and 100");
  return pageSize;
}

function visibilityFlag(flags: Flags): string | undefined {
  const visibility = stringFlag(flags, "visibility") || undefined;
  if (visibility && visibility !== "public" && visibility !== "private") throw new Error("--visibility must be public or private");
  return visibility;
}

function kbTypeFlag(flags: Flags, required: boolean): string | undefined {
  const type = stringFlag(flags, "type", { required }) || undefined;
  if (type && !KB_TYPES.includes(type)) throw new Error(`--type must be one of: ${KB_TYPES.join(", ")}`);
  return type;
}

export async function agentsKbFoldersList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const pageSize = pageSizeFlag(flags);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>("/agents/v4/kb/folders/list", {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey,
    query: { limit: pageSize, offset: zeroBasedPage(flags) * pageSize, search: stringFlag(flags, "search") || undefined }
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbFoldersCreate(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const projectKey = await selectedProject(flags);
  const body: Record<string, unknown> = {
    ...(await jsonBodyFlag(flags)),
    ...compact({
      description: stringFlag(flags, "description") || undefined,
      name: stringFlag(flags, "name") || undefined,
      visibility: visibilityFlag(flags)
    }),
    project_key: projectKey
  };
  if (!body.name) throw new Error("Missing --name");
  if (!body.description) throw new Error("Missing --description");

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/kb/folder/create", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Create knowledge folder '${String(body.name)}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/kb/folder/create", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbFoldersUpdate(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const changes = {
    ...(await jsonBodyFlag(flags)),
    ...compact({
      description: stringFlag(flags, "description") || undefined,
      name: stringFlag(flags, "name") || undefined,
      visibility: visibilityFlag(flags)
    })
  };
  if (Object.keys(changes).length === 0) throw new Error("Nothing to update: pass --name, --description, --visibility, --body or --file.");
  const projectKey = await selectedProject(flags);
  // A sparse patch server-side: only the fields sent are written.
  const body = { ...changes, folder_id: id, project_key: projectKey };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/kb/folder/update", method: "PUT", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Update knowledge folder '${id}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/kb/folder/update", {
    body,
    impersonatedProjectAuth: true,
    method: "PUT",
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbFoldersDelete(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/kb/folder/delete", method: "DELETE", query: { folder_id: id } }, flags);
    return;
  }

  await confirmMutation(flags, `Delete knowledge folder '${id}' and the knowledge in it. This cannot be undone.`);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>("/agents/v4/kb/folder/delete", {
    impersonatedProjectAuth: true,
    method: "DELETE",
    ...requestContext(flags),
    projectTenantId: projectKey,
    query: { folder_id: id }
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbFoldersAgents(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>("/agents/v4/kb/folder/agents", {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey,
    query: { folder_id: id }
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbList(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const folderId = stringFlag(flags, "folder", { required: true });
  const pageSize = pageSizeFlag(flags);
  const type = kbTypeFlag(flags, false);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>("/agents/v4/kb/knowledges", {
    body: compact({
      folder_id: folderId,
      kb_type: type,
      limit: pageSize,
      offset: zeroBasedPage(flags) * pageSize,
      search: stringFlag(flags, "search") || undefined
    }),
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbAddText(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const folderId = stringFlag(flags, "folder", { required: true });
  const text = (await textOrFile(stringFlag(flags, "text"), stringFlag(flags, "text-file"), "text"))?.trim() ?? "";
  if (text.length < 100 || text.length > 10_000) {
    throw new Error(`Provide 100 to 10000 characters with --text or --text-file (got ${text.length}). Split a longer text into several items.`);
  }
  const body = { folder_id: folderId, project_key: await selectedProject(flags), text, ...compact({ visibility: visibilityFlag(flags) }) };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/kb/text", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Add a text to knowledge folder '${folderId}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/kb/text", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: body.project_key
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbAddLink(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const folderId = stringFlag(flags, "folder", { required: true });
  const link = stringFlag(flags, "link", { required: true });
  if (!/^https?:\/\//.test(link)) throw new Error("--link must start with http:// or https://");
  const body = {
    allow_recursive: booleanFlag(flags, "recursive"),
    folder_id: folderId,
    link,
    project_key: await selectedProject(flags),
    ...compact({ visibility: visibilityFlag(flags) })
  };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/kb/link", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Add ${link} to knowledge folder '${folderId}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/kb/link", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: body.project_key
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbAddQa(argv: string[]): Promise<void> {
  const { flags } = parseCommand(argv);
  const folderId = stringFlag(flags, "folder", { required: true });
  const body = {
    answer: stringFlag(flags, "answer", { required: true }),
    folder_id: folderId,
    project_key: await selectedProject(flags),
    question: stringFlag(flags, "question", { required: true }),
    ...compact({ visibility: visibilityFlag(flags) })
  };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/kb/qa", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Add a question and answer to knowledge folder '${folderId}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/kb/qa", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: body.project_key
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbUpdate(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const type = kbTypeFlag(flags, true);
  const content = await textOrFile(stringFlag(flags, "content"), stringFlag(flags, "content-file"), "content");
  const question = stringFlag(flags, "question") || undefined;
  const visibility = visibilityFlag(flags);
  if (content === undefined && !visibility) throw new Error("Nothing to update: pass --content, --content-file or --visibility.");
  // The server writes question and answer together, so one without the other would erase it.
  if (type === "qa" && content !== undefined && !question) throw new Error("A qa item needs --question together with --content (the answer): the server replaces both.");
  const body = { kb_id: id, project_key: await selectedProject(flags), type, ...compact({ content, question, visibility }) };

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/kb/update", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Update knowledge item '${id}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/kb/update", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: body.project_key
  });
  writeOutput(checkAgentsResult(result), flags);
}

export async function agentsKbDelete(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });

  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: `/agents/v4/kb/delete/${id}`, method: "DELETE" }, flags);
    return;
  }

  await confirmMutation(flags, `Delete knowledge item '${id}'. This cannot be undone.`);
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>(`/agents/v4/kb/delete/${encodeURIComponent(id)}`, {
    impersonatedProjectAuth: true,
    method: "DELETE",
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}

/** Searches the folders attached to an agent, the way the agent does; it changes nothing but spends AI credits. */
export async function agentsKbTest(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const agentId = args[0] || stringFlag(flags, "id", { required: true });
  const query = stringFlag(flags, "query", { required: true });
  const threshold = Number(stringFlag(flags, "score-threshold", { defaultValue: "0.3" }));
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) throw new Error("--score-threshold must be a number from 0 to 1");
  const projectKey = await selectedProject(flags);
  const result = await blocksRequest<unknown>(`/agents/v4/kb/retrieval-test/${encodeURIComponent(agentId)}`, {
    body: { query, score_threshold: threshold, top_k: integerFlag(flags, "top-k", 5) },
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}
