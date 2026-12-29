import { readFile } from "node:fs/promises";
import { isRecord } from "./data-response.js";
import { CliActionableError } from "./errors.js";

/**
 * Shared pieces of the `agents` family (blocks-agents, gateway service `/agents/v4`).
 * The service is FastAPI with snake_case bodies, and its answers do not use the
 * `isSuccess` envelope `blocksRequest` checks: agent and knowledge writes answer
 * `is_success`, folder writes answer `success`.
 */

/** Throws when a 2xx answer says the operation failed; returns the answer otherwise. */
export function checkAgentsResult<T>(result: T): T {
  if (isRecord(result) && (result.is_success === false || result.success === false)) {
    const reason = [result.detail, result.message].find((value) => typeof value === "string" && value);
    throw new Error(`Blocks Agents reported a failure${reason ? `: ${reason}` : "."}`);
  }
  return result;
}

/** The agent of a `GET /agents/query/{id}` answer (`{ agent: {...} }`). */
export function agentOf(response: unknown): Record<string, unknown> {
  if (isRecord(response) && isRecord(response.agent) && response.agent.id) return response.agent;
  throw new Error("Unexpected agent response shape: no agent in the answer.");
}

/** `--tools none` empties a list: a shell cannot pass an empty flag value reliably. */
export function clearable(ids: string[] | undefined): string[] | undefined {
  return ids?.length === 1 && ids[0].toLowerCase() === "none" ? [] : ids;
}

/** Text given inline or as a file path; the two flags exclude each other. */
export async function textOrFile(inline: string, file: string, name: string): Promise<string | undefined> {
  if (inline && file) throw new Error(`Pass --${name} or --${name}-file, not both.`);
  if (!file) return inline || undefined;
  const text = await readFile(file, "utf8");
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;
}

const MAX_TOKENS_CEILING = 10_000;

/**
 * `llm_config` for switching an agent to `modelId`, a row of `GET /agents/models`. As in the
 * console, the deployment is the selection and the temperature and token limit start from the new
 * model's defaults; the agent's prompt is kept.
 */
export function modelSelection(models: unknown, modelId: string): Record<string, unknown> {
  const model = (Array.isArray(models) ? models : []).filter(isRecord).find((row) => row.id === modelId);
  if (!model) {
    throw new CliActionableError(
      `Model '${modelId}' is not available to this project.`,
      "agent_model_not_found",
      "Run 'blocks agents models list --json' and pass a chat model's id."
    );
  }
  if ((model.model_type ?? "chat") !== "chat") {
    throw new CliActionableError(
      `Model '${modelId}' is a ${String(model.model_type)} model; an agent needs a chat model.`,
      "agent_model_not_chat",
      "Run 'blocks agents models list --json' and pick a row whose model_type is chat."
    );
  }
  const isBlocks = model.is_system !== false;
  const temperature = typeof model.default_temp === "number" ? model.default_temp : 0.7;
  const maxTokens = typeof model.max_tokens === "number" ? model.max_tokens : MAX_TOKENS_CEILING;
  return {
    deployment_id: isBlocks ? model.deployment_id ?? null : null,
    is_blocks_provider: isBlocks,
    max_tokens: Math.min(maxTokens, MAX_TOKENS_CEILING),
    model_id: isBlocks ? null : modelId,
    model_name: model.model_name,
    provider: model.provider,
    temperature: Math.min(Math.max(temperature, 0), 1)
  };
}

export type AgentAnswer = {
  assistantMessageId: string | null;
  content: string;
  conversationId: string | null;
  /** completed, cancelled, or the reason the turn paused (`approval_pending`, `auth_pending`). */
  finishReason: string;
};

/**
 * Reads the whole event stream of `POST /collaboration/completion` into one answer. The stream is
 * used rather than `isStream: false` because its keepalives hold the connection open through a long
 * turn, and because it names the conversation even when the turn then fails.
 */
export function parseAnswerStream(stream: string, knownConversationId?: string): AgentAnswer {
  let conversationId = knownConversationId ?? null;
  let assistantMessageId: string | null = null;
  const content: string[] = [];

  for (const line of stream.split(/\r?\n/)) {
    if (!line.startsWith("data:")) continue;
    let frame: unknown;
    try {
      frame = JSON.parse(line.slice("data:".length));
    } catch {
      continue;
    }
    if (!isRecord(frame)) continue;
    const response = isRecord(frame.response) ? frame.response : {};
    const chunk = isRecord(frame.streamingResponse) ? frame.streamingResponse : {};
    const type = chunk.type ?? frame.type;
    const frameConversation = response.conversationId ?? response.conversation_id;
    if (!conversationId && typeof frameConversation === "string") conversationId = frameConversation;

    if (type === "LLM_ANSWER") {
      if (typeof chunk.data === "string") content.push(chunk.data);
      if (isRecord(response.message) && typeof response.message.id === "string") assistantMessageId = response.message.id;
    } else if (type === "SERVER_ERROR") {
      const reason = [chunk.error, frame.error].find((value) => typeof value === "string" && value) ?? "The turn failed.";
      throw new CliActionableError(
        String(reason),
        typeof chunk.code === "string" && chunk.code ? chunk.code : "agent_turn_failed",
        conversationId ? `The conversation is '${conversationId}'.` : undefined
      );
    } else if (type === "END_OF_STREAM" || type === "STREAM_CANCELLED" || type === "QUEUED_REQUEST_CANCELLED") {
      const ended = typeof chunk.reason === "string" && chunk.reason ? chunk.reason : "completed";
      return {
        assistantMessageId,
        content: content.join(""),
        conversationId,
        finishReason: type === "END_OF_STREAM" ? ended : "cancelled"
      };
    }
  }

  throw new CliActionableError(
    "The agent's answer ended before it was complete.",
    "agent_answer_incomplete",
    conversationId
      ? `The turn may still be running in conversation '${conversationId}'. Do not re-send the question blindly: tools the agent uses may already have run.`
      : "Do not re-send the question blindly: tools the agent uses may already have run."
  );
}
