import { readFile } from "node:fs/promises";
import { booleanFlag, optionalBooleanFlag, optionalIntegerFlag, stringFlag } from "../../lib/args.js";
import { agentOf, checkAgentsResult, clearable, modelSelection, textOrFile } from "../../lib/agents.js";
import { blocksRequest } from "../../lib/api.js";
import { confirmMutation } from "../../lib/confirm.js";
import { isRecord } from "../../lib/data-response.js";
import { compact, jsonBodyFlag, listFlag } from "../../lib/json-flag.js";
import { writeOutput } from "../../lib/output.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

type Flags = Record<string, string | boolean>;

/** The server's own switch for a list; attaching items turns it on unless the caller set it. */
function switchFor(ids: string[] | undefined, explicit: boolean | undefined): boolean | undefined {
  return explicit ?? (ids && ids.length > 0 ? true : undefined);
}

function numberFlag(value: string, name: string, max: number): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) throw new Error(`--${name} must be a number from 0 to ${max}`);
  return parsed;
}

async function responseFlags(flags: Flags): Promise<Record<string, unknown>> {
  const type = stringFlag(flags, "response-type") || undefined;
  const schemaFile = stringFlag(flags, "response-schema-file");
  if (type && type !== "text" && type !== "json") throw new Error("--response-type must be text or json");
  if (schemaFile && type === "text") throw new Error("--response-schema-file needs --response-type json");
  if (type === "json" && !schemaFile) throw new Error("--response-type json needs --response-schema-file <path.json>");
  if (!schemaFile) return compact({ response_type: type });
  return { response_format: await readFile(schemaFile, "utf8"), response_type: "json" };
}

/**
 * `update-ai-configurations` patches at the top level (an omitted field is kept) but replaces every
 * nested object it is sent: `llm_config` without `base_prompt` erases the agent's prompt. The nested
 * objects are read first and merged. Tool and subagent ids are only read when their switch is true in
 * the same request, so the switch is sent along with them.
 */
export async function agentsConfigure(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const id = args[0] || stringFlag(flags, "id", { required: true });
  const payload = await jsonBodyFlag(flags);

  const folders = clearable(listFlag(flags, "folders"));
  const tools = clearable(listFlag(flags, "tools"));
  const skills = clearable(listFlag(flags, "skills"));
  const subagents = clearable(listFlag(flags, "subagents"));
  const enableTools = optionalBooleanFlag(flags, "enable-tools");
  const enableSubagents = optionalBooleanFlag(flags, "enable-subagents");
  if (tools && enableTools === false) throw new Error("--tools cannot be changed together with --enable-tools=false: the server ignores the list.");
  if (subagents && enableSubagents === false) throw new Error("--subagents cannot be changed together with --enable-subagents=false: the server ignores the list.");

  const modelId = stringFlag(flags, "model");
  const llm = compact({
    base_prompt: await textOrFile(stringFlag(flags, "prompt"), stringFlag(flags, "prompt-file"), "prompt"),
    max_tokens: optionalIntegerFlag(flags, "max-tokens"),
    temperature: numberFlag(stringFlag(flags, "temperature"), "temperature", 2)
  });
  const rag = compact({
    score_threshold: numberFlag(stringFlag(flags, "score-threshold"), "score-threshold", 1),
    top_k: optionalIntegerFlag(flags, "top-k")
  });
  const memory = compact({ enable_memory: optionalBooleanFlag(flags, "enable-memory") });
  const sandbox = compact({ enable_sandbox: optionalBooleanFlag(flags, "enable-sandbox") });

  const changes: Record<string, unknown> = {
    ...payload,
    ...(await responseFlags(flags)),
    ...compact({
      enable_guardrails: optionalBooleanFlag(flags, "enable-guardrails"),
      enable_questions_suggestions: optionalBooleanFlag(flags, "enable-suggestions"),
      enable_rag: switchFor(folders, optionalBooleanFlag(flags, "enable-rag")),
      enable_skills: switchFor(skills, optionalBooleanFlag(flags, "enable-skills")),
      enable_subagents: subagents ? true : enableSubagents,
      enable_tools: tools ? true : enableTools,
      enable_web_tools: optionalBooleanFlag(flags, "enable-web-tools"),
      folder_ids: folders,
      skill_ids: skills,
      subagent_ids: subagents,
      tool_ids: tools
    })
  };
  const nested: Record<string, Record<string, unknown>> = { llm_config: llm, memory_config: memory, rag_config: rag, sandbox_config: sandbox };
  const nestedChanged = Object.entries(nested).some(([key, value]) => Object.keys(value).length > 0 || isRecord(payload[key]));
  if (Object.keys(changes).length === 0 && !nestedChanged && !modelId) {
    throw new Error("Nothing to configure. Run 'blocks help agents configure' for the flags.");
  }

  const projectKey = await selectedProject(flags);
  const current = agentOf(await blocksRequest<unknown>(`/agents/v4/agents/query/${encodeURIComponent(id)}`, {
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  }));
  const selection = modelId
    ? modelSelection(await blocksRequest<unknown>("/agents/v4/agents/models", {
      impersonatedProjectAuth: true,
      ...requestContext(flags),
      projectTenantId: projectKey
    }), modelId)
    : {};

  for (const [key, value] of Object.entries(nested)) {
    const merged = { ...(isRecord(payload[key]) ? payload[key] : {}), ...(key === "llm_config" ? selection : {}), ...value };
    if (Object.keys(merged).length > 0) changes[key] = { ...(isRecord(current[key]) ? current[key] : {}), ...merged };
  }
  // The server reads rag_config only when enable_rag is in the same request.
  if (changes.rag_config && changes.enable_rag === undefined) changes.enable_rag = current.enable_rag !== false;

  const body = { ...changes, agent_id: id, project_key: projectKey };
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/agents/update-ai-configurations", method: "POST", request: body }, flags);
    return;
  }

  await confirmMutation(flags, `Configure agent '${String(current.name ?? id)}'.`);
  const result = await blocksRequest<unknown>("/agents/v4/agents/update-ai-configurations", {
    body,
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey
  });
  writeOutput(checkAgentsResult(result), flags);
}
