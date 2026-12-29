import { booleanFlag, stringFlag } from "../../lib/args.js";
import { parseAnswerStream, textOrFile } from "../../lib/agents.js";
import { blocksRequest } from "../../lib/api.js";
import { confirmMutation } from "../../lib/confirm.js";
import { compact } from "../../lib/json-flag.js";
import { writeOutput } from "../../lib/output.js";
import { requestContext } from "../../lib/request-context.js";
import { parseCommand, selectedProject } from "../../lib/workspace.js";

/** One turn with an agent. It spends AI credits and the agent may use its tools, hence the confirmation. */
export async function agentsAsk(argv: string[]): Promise<void> {
  const { args, flags } = parseCommand(argv);
  const conversationId = stringFlag(flags, "conversation-id") || undefined;
  const temporary = booleanFlag(flags, "temporary");
  if (conversationId && temporary) throw new Error("--temporary applies to a new conversation, not together with --conversation-id.");

  // A follow-up is addressed by its conversation, so there the only positional is the question.
  const words = [...args];
  const agentId = conversationId ? undefined : words.shift() || stringFlag(flags, "id", { required: true });
  if (words.length > 1) throw new Error("Quote the question so it is one argument.");
  const question = words[0] || (await textOrFile(stringFlag(flags, "question"), stringFlag(flags, "question-file"), "question"))?.trim();
  if (!question) throw new Error("Provide the question as an argument, or with --question or --question-file.");

  const body = compact({
    agentId,
    conversationId,
    isStream: true,
    isTemporary: temporary || undefined,
    message: { content: question }
  });
  if (booleanFlag(flags, "dry-run")) {
    writeOutput({ dryRun: true, endpoint: "/agents/v4/collaboration/completion", method: "POST", request: body }, flags);
    return;
  }

  const target = conversationId ? `Continue conversation '${conversationId}'` : `Ask agent '${agentId}'`;
  await confirmMutation(flags, `${target}. This spends AI credits, and the agent may use its tools.`);
  const projectKey = await selectedProject(flags);
  const stream = await blocksRequest<string>("/agents/v4/collaboration/completion", {
    body,
    headers: { Accept: "text/event-stream" },
    impersonatedProjectAuth: true,
    ...requestContext(flags),
    projectTenantId: projectKey,
    responseType: "text"
  });
  writeOutput(parseAnswerStream(stream, conversationId), flags);
}
