import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdir, mkdtemp, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import test from "node:test";

import { modelSelection, parseAnswerStream } from "../dist/lib/agents.js";
import { AGENTS_SERVICE, collectAgentsRoutes, matches, verifyEndpoints } from "../scripts/verify-endpoints.mjs";

const bin = resolve(import.meta.dirname, "..", "bin", "run.js");
process.env.BLOCKS_NO_UPDATE_CHECK = "1";
const ID = "11111111-1111-4111-8111-111111111111";

const MODELS = [
  { id: "m-blocks", is_system: true, provider: "azure", model_name: "gpt-x", deployment_id: "dep-1", model_type: "chat", default_temp: 1.5, max_tokens: 64000 },
  { id: "m-own", is_system: false, provider: "openai", model_name: "mine", deployment_id: "m-own", model_type: "chat", default_temp: 0.2, max_tokens: 4000 },
  { id: "m-embed", is_system: true, provider: "azure", model_name: "embed", model_type: "embedding" }
];

function storedAgent() {
  return {
    id: ID,
    name: "Support",
    description: "Answers questions",
    tags: ["help"],
    enable_rag: false,
    folder_ids: ["f-old"],
    tool_ids: ["t-old"],
    llm_config: { provider: "azure", model_name: "old", deployment_id: "dep-0", is_blocks_provider: true, model_id: null, temperature: 0.4, max_tokens: 900, base_prompt: "Keep me" },
    rag_config: { top_k: 5, score_threshold: 0.3, dense_weight: 0.9 },
    memory_config: { enable_memory: true, last_n_conversations: 5 }
  };
}

const sse = (...frames) => `: connected\n\n${frames.map((frame) => `data: ${JSON.stringify(frame)}\n\n`).join(": keepalive\n\n")}`;
const answer = (data) => ({ type: "WS", response: { conversationId: "c-1", message: { id: "a-1" } }, streamingResponse: { type: "LLM_ANSWER", data } });

/** `overrides` maps "VERB path" to `{ status, body }` or a raw string body. */
async function withServer(overrides, work) {
  const requests = [];
  const server = createServer(async (request, response) => {
    const chunks = [];
    for await (const chunk of request) chunks.push(chunk);
    const url = new URL(request.url, "http://127.0.0.1");
    const text = Buffer.concat(chunks).toString("utf8");
    requests.push({ method: request.method, path: url.pathname, query: Object.fromEntries(url.searchParams), headers: request.headers, body: text ? JSON.parse(text) : undefined });
    const key = `${request.method} ${url.pathname}`;
    const defaults = {
      [`GET /agents/v4/agents/query/${ID}`]: { agent: storedAgent() },
      "GET /agents/v4/agents/models": MODELS,
      [`GET /agents/v4/agents/soul/${ID}`]: { agentId: ID, source: "agent", content: "old", revision: 4, editable: true }
    };
    const reply = overrides[key] ?? { body: defaults[key] ?? { is_success: true, item_id: ID } };
    response.statusCode = reply.status ?? 200;
    response.setHeader("content-type", typeof reply === "string" ? "text/event-stream" : "application/json");
    response.end(typeof reply === "string" ? reply : JSON.stringify(reply.body));
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const url = `http://127.0.0.1:${server.address().port}`;

  const base = await mkdtemp(join(tmpdir(), "blocks-agents-"));
  const cwd = join(base, "workspace");
  const configDir = join(base, "config");
  await mkdir(cwd, { recursive: true });
  await mkdir(configDir, { recursive: true });
  await writeFile(join(configDir, "config.json"), JSON.stringify({
    activeAccount: "alpha",
    accounts: { alpha: { apiUrl: url, clientId: "client-id", createdAt: "2026-01-01T00:00:00.000Z", oidcUrl: "https://iam.example.test", osUrl: url, rootTenantId: "alpha-root", scope: "openid", updatedAt: "2026-01-01T00:00:00.000Z", selectedProject: { tenantId: "target-project" } } }
  }));
  await writeFile(join(configDir, "tokens.json"), JSON.stringify({
    accounts: { alpha: { projects: { "target-project": { accessToken: "project-token", expiresAt: new Date(Date.now() + 3_600_000).toISOString() } } } }
  }));

  const run = (...args) => new Promise((done) => {
    const env = { ...process.env, BLOCKS_CONFIG_DIR: configDir, BLOCKS_SECRET_STORE: "file", BLOCKS_OPEN_BROWSER: "0", BLOCKS_STRICT_FLAGS: "1" };
    const child = spawn(process.execPath, [bin, ...args, "--json"], { cwd, env, stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr += chunk; });
    child.on("close", (status) => done({ status, stdout, stderr, output: stdout + stderr }));
  });
  const calls = () => requests.filter(({ path }) => path.startsWith("/agents/v4/"));
  const writes = () => calls().filter(({ method, path }) => method !== "GET" || path.includes("publish-agents"));
  try {
    await work({ calls, cwd, run, writes });
  } finally {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
  }
}

function ok(result) {
  assert.equal(result.status, 0, result.output);
  return JSON.parse(result.stdout);
}

test("agents list sends the root key with the project token, and pages by offset", async () => {
  await withServer({}, async ({ calls, run }) => {
    ok(await run("agents", "list", "--search", "sup", "--page", "3", "--page-size", "10", "--disabled=false"));
    const [call] = calls();
    assert.equal(call.path, "/agents/v4/agents/queries");
    assert.deepEqual(call.body, { is_disabled: false, limit: 10, offset: 20, search: "sup" });
    assert.equal(call.headers.authorization, "Bearer project-token");
    assert.equal(call.headers["x-blocks-key"], "alpha-root");
  });
});

test("agents create asks for no avatar unless told to, and refuses a short name", async () => {
  await withServer({}, async ({ run, writes }) => {
    ok(await run("agents", "create", "--name", "Support", "--description", "d", "--yes"));
    assert.deepEqual(writes()[0].body, { description: "d", generateAvatarWithAI: false, name: "Support", project_key: "target-project" });
    const short = await run("agents", "create", "--name", "ab", "--yes");
    assert.notEqual(short.status, 0);
    assert.equal(writes().length, 1);
  });
});

test("agents update carries the description and tags the server would erase", async () => {
  await withServer({}, async ({ run, writes }) => {
    ok(await run("agents", "update", ID, "--name", "Help desk", "--yes"));
    assert.deepEqual(writes()[0].body, { agent_id: ID, description: "Answers questions", name: "Help desk", project_key: "target-project", tags: ["help"] });
    ok(await run("agents", "update", ID, "--tags", "none", "--yes"));
    assert.deepEqual(writes()[1].body.tags, []);
  });
});

test("agents configure keeps the prompt when only the temperature changes", async () => {
  await withServer({}, async ({ run, writes }) => {
    ok(await run("agents", "configure", ID, "--temperature", "0", "--yes"));
    assert.deepEqual(writes()[0].body, { agent_id: ID, llm_config: { ...storedAgent().llm_config, temperature: 0 }, project_key: "target-project" });
  });
});

test("agents configure --model picks the deployment and the model's defaults, and explicit flags win", async () => {
  await withServer({}, async ({ run, writes }) => {
    ok(await run("agents", "configure", ID, "--model", "m-blocks", "--max-tokens", "500", "--yes"));
    assert.deepEqual(writes()[0].body.llm_config, {
      base_prompt: "Keep me", deployment_id: "dep-1", is_blocks_provider: true, max_tokens: 500, model_id: null, model_name: "gpt-x", provider: "azure", temperature: 1
    });
    const embedding = await run("agents", "configure", ID, "--model", "m-embed", "--yes");
    assert.match(embedding.output, /agent_model_not_chat|needs a chat model/);
    assert.equal(writes().length, 1);
  });
});

test("agents configure sends each list with its switch, and none empties a list", async () => {
  await withServer({}, async ({ run, writes }) => {
    ok(await run("agents", "configure", ID, "--folders", "f1,f2", "--tools", "t1", "--subagents", "none", "--yes"));
    assert.deepEqual(writes()[0].body, {
      agent_id: ID, enable_rag: true, enable_subagents: true, enable_tools: true, folder_ids: ["f1", "f2"], project_key: "target-project", subagent_ids: [], tool_ids: ["t1"]
    });
    const conflict = await run("agents", "configure", ID, "--tools", "t1", "--enable-tools=false", "--yes");
    assert.notEqual(conflict.status, 0);
  });
});

test("agents configure --top-k merges retrieval settings without switching knowledge on", async () => {
  await withServer({}, async ({ run, writes }) => {
    ok(await run("agents", "configure", ID, "--top-k", "9", "--yes"));
    assert.deepEqual(writes()[0].body.rag_config, { top_k: 9, score_threshold: 0.3, dense_weight: 0.9 });
    assert.equal(writes()[0].body.enable_rag, false);
  });
});

test("agents configure reads a payload file, a prompt file and a response schema", async () => {
  await withServer({}, async ({ cwd, run, writes }) => {
    await writeFile(join(cwd, "p.json"), JSON.stringify({ guardrails: { pii: { enabled: true } }, memory_config: { last_n_conversations: 2 } }));
    await writeFile(join(cwd, "prompt.md"), "New prompt");
    await writeFile(join(cwd, "schema.json"), "{\"type\":\"object\"}");
    ok(await run("agents", "configure", ID, "--file", "p.json", "--prompt-file", "prompt.md", "--response-type", "json", "--response-schema-file", "schema.json", "--yes"));
    const { body } = writes()[0];
    assert.deepEqual(body.guardrails, { pii: { enabled: true } });
    assert.deepEqual(body.memory_config, { enable_memory: true, last_n_conversations: 2 });
    assert.equal(body.llm_config.base_prompt, "New prompt");
    assert.equal(body.response_type, "json");
    assert.equal(body.response_format, "{\"type\":\"object\"}");
  });
});

test("every agents mutation previews under --dry-run and refuses to run without --yes", async () => {
  const mutations = [
    ["create", "--name", "Support"], ["update", ID, "--name", "New"], ["configure", ID, "--temperature", "1"],
    ["enable", ID], ["disable", ID], ["archive", ID], ["unarchive", ID], ["publish", ID], ["delete", ID], ["restore", ID],
    ["ask", ID, "hi"], ["soul", "set", ID, "--content", "x"], ["soul", "clear", ID],
    ["kb", "folders", "create", "--name", "n", "--description", "d"], ["kb", "folders", "update", "f", "--name", "n"], ["kb", "folders", "delete", "f"],
    ["kb", "add-text", "--folder", "f", "--text", "x".repeat(100)], ["kb", "add-link", "--folder", "f", "--link", "https://example.test"],
    ["kb", "add-qa", "--folder", "f", "--question", "q", "--answer", "a"], ["kb", "update", "k", "--type", "text", "--content", "c"], ["kb", "delete", "k"]
  ];
  await withServer({}, async ({ run, writes }) => {
    await Promise.all(mutations.map(async (args) => {
      const preview = ok(await run("agents", ...args, "--dry-run"));
      assert.equal(preview.dryRun, true, args.join(" "));
      assert.match(preview.endpoint, /^\/agents\/v4\//);
      const unconfirmed = await run("agents", ...args);
      assert.notEqual(unconfirmed.status, 0, args.join(" "));
      assert.match(unconfirmed.output, /Confirmation required/, args.join(" "));
    }));
    assert.deepEqual(writes(), []);
  });
});

test("status, publish, delete and restore call their routes", async () => {
  await withServer({}, async ({ run, writes }) => {
    ok(await run("agents", "disable", ID, "--yes"));
    ok(await run("agents", "unarchive", ID, "--yes"));
    ok(await run("agents", "publish", ID, "--yes"));
    ok(await run("agents", "delete", ID, "--yes"));
    ok(await run("agents", "restore", ID, "--yes"));
    assert.deepEqual(writes().map(({ method, path }) => `${method} ${path}`), [
      "POST /agents/v4/agents/change-status", "POST /agents/v4/agents/change-status",
      `GET /agents/v4/agents/publish-agents/${ID}`, `DELETE /agents/v4/agents/delete/${ID}`, `POST /agents/v4/agents/${ID}/restore`
    ]);
    assert.deepEqual(writes()[0].body, { agent_id: ID, is_disabled: true, project_key: "target-project" });
    assert.deepEqual(writes()[1].body, { agent_id: ID, is_archived: false, project_key: "target-project" });
  });
});

test("a failure inside a 200 answer fails the command with the service's reason", async () => {
  await withServer({
    "POST /agents/v4/agents/change-status": { body: { is_success: false, detail: "Agent not found" } },
    "DELETE /agents/v4/kb/folder/delete": { body: { success: false, message: "Folder is attached to 1 agent(s)" } }
  }, async ({ run }) => {
    const status = await run("agents", "enable", ID, "--yes");
    assert.notEqual(status.status, 0);
    assert.match(status.output, /Agent not found/);
    const folder = await run("agents", "kb", "folders", "delete", "f1", "--yes");
    assert.notEqual(folder.status, 0);
    assert.match(folder.output, /attached to 1 agent/);
  });
});

test("soul set carries the revision it read, and clear sends an empty text", async () => {
  await withServer({}, async ({ cwd, run, writes }) => {
    await writeFile(join(cwd, "soul.md"), "\ufeff# Calm\n");
    ok(await run("agents", "soul", "set", ID, "--content-file", "soul.md", "--yes"));
    assert.deepEqual(writes()[0].body, { agentId: ID, content: "# Calm", expectedRevision: 4 });
    ok(await run("agents", "soul", "clear", ID, "--expected-revision", "7", "--yes"));
    assert.deepEqual(writes()[1].body, { agentId: ID, content: "", expectedRevision: 7 });
    const long = await run("agents", "soul", "set", ID, "--content", "x".repeat(8001), "--yes");
    assert.match(long.output, /at most 8000/);
  });
});

test("agents ask joins the streamed answer and returns the conversation to continue", async () => {
  await withServer({
    "POST /agents/v4/collaboration/completion": sse(
      { type: "CONVERSATION_CREATED", response: { conversationId: "c-1" } }, answer("Thirty "), answer("days."), { type: "WS", streamingResponse: { type: "END_OF_STREAM" } }
    )
  }, async ({ run, writes }) => {
    assert.deepEqual(ok(await run("agents", "ask", ID, "How long?", "--temporary", "--yes")), {
      assistantMessageId: "a-1", content: "Thirty days.", conversationId: "c-1", finishReason: "completed"
    });
    assert.deepEqual(writes()[0].body, { agentId: ID, isStream: true, isTemporary: true, message: { content: "How long?" } });
    ok(await run("agents", "ask", "--conversation-id", "c-1", "And abroad?", "--yes"));
    assert.deepEqual(writes()[1].body, { conversationId: "c-1", isStream: true, message: { content: "And abroad?" } });
  });
});

test("an answer stream that fails, pauses or stops early is never reported as an answer", () => {
  const created = { type: "CONVERSATION_CREATED", response: { conversationId: "c-9" } };
  assert.throws(
    () => parseAnswerStream(sse(created, { streamingResponse: { type: "SERVER_ERROR", error: "No credits", code: "credits_empty" } })),
    (error) => error.code === "credits_empty" && error.message === "No credits" && error.nextStep.includes("c-9")
  );
  assert.throws(() => parseAnswerStream(sse(created, answer("half"))), (error) => error.code === "agent_answer_incomplete" && error.nextStep.includes("c-9"));
  assert.equal(parseAnswerStream(sse(created, { streamingResponse: { type: "END_OF_STREAM", reason: "approval_pending" } })).finishReason, "approval_pending");
  assert.equal(parseAnswerStream(sse(created, { streamingResponse: { type: "STREAM_CANCELLED" } })).finishReason, "cancelled");
});

test("a custom model is selected by its id, not as a Blocks deployment", () => {
  assert.deepEqual(modelSelection(MODELS, "m-own"), {
    deployment_id: null, is_blocks_provider: false, max_tokens: 4000, model_id: "m-own", model_name: "mine", provider: "openai", temperature: 0.2
  });
  assert.throws(() => modelSelection(MODELS, "nope"), (error) => error.code === "agent_model_not_found");
});

test("kb commands send the bodies the service binds", async () => {
  await withServer({}, async ({ run, writes }) => {
    const text = "x".repeat(120);
    ok(await run("agents", "kb", "list", "--folder", "f1", "--type", "qa"));
    ok(await run("agents", "kb", "add-text", "--folder", "f1", "--text", text, "--yes"));
    ok(await run("agents", "kb", "add-link", "--folder", "f1", "--link", "https://example.test/a", "--recursive", "--yes"));
    ok(await run("agents", "kb", "update", "k1", "--type", "qa", "--question", "q", "--content", "a", "--yes"));
    ok(await run("agents", "kb", "folders", "update", "f1", "--name", "New", "--yes"));
    ok(await run("agents", "kb", "test", ID, "--query", "refunds"));
    const project_key = "target-project";
    assert.deepEqual(writes().map(({ method, path, body }) => [method, path, body]), [
      ["POST", "/agents/v4/kb/knowledges", { folder_id: "f1", kb_type: "qa", limit: 20, offset: 0 }],
      ["POST", "/agents/v4/kb/text", { folder_id: "f1", project_key, text }],
      ["POST", "/agents/v4/kb/link", { allow_recursive: true, folder_id: "f1", link: "https://example.test/a", project_key }],
      ["POST", "/agents/v4/kb/update", { content: "a", kb_id: "k1", project_key, question: "q", type: "qa" }],
      ["PUT", "/agents/v4/kb/folder/update", { folder_id: "f1", name: "New", project_key }],
      ["POST", `/agents/v4/kb/retrieval-test/${ID}`, { query: "refunds", score_threshold: 0.3, top_k: 5 }]
    ]);
    const halfQa = await run("agents", "kb", "update", "k1", "--type", "qa", "--content", "a", "--yes");
    assert.match(halfQa.output, /needs --question/);
    const short = await run("agents", "kb", "add-text", "--folder", "f1", "--text", "short", "--yes");
    assert.match(short.output, /100 to 10000/);
  });
});

test("verify-endpoints reads FastAPI routes under their mount prefix and reports a wrong one", async () => {
  const root = await mkdtemp(join(tmpdir(), "blocks-agents-verify-"));
  const put = async (path, text) => {
    await mkdir(join(root, path, ".."), { recursive: true });
    await writeFile(join(root, path), text);
  };
  assert.equal(collectAgentsRoutes(join(root, "blocks-agents")), null);
  await put("cli/src/calls.ts", 'blocksRequest("/agents/v4/agents/create", { body });\nblocksRequest(`/agents/v4/agents/query/${id}`, {});\n');
  assert.match(verifyEndpoints(join(root, "cli"), root).stdout[0], /blocks-agents/);

  const [main, agent] = AGENTS_SERVICE.mounts;
  await put(`blocks-agents/${main.file}`, 'api_router.include_router(\n    chat.router,\n    prefix="/collaboration",\n)\n');
  await put(`blocks-agents/${main.routesDir}/chat.py`, '@router.post(\n    "/completion",\n)\nasync def completion(): ...\n');
  await put(`blocks-agents/${agent.file}`, 'api_router.include_router(things.router, prefix="/agents", tags=["Agents"])\n# api_router.include_router(old.router, prefix="/old")\n');
  await put(`blocks-agents/${agent.routesDir}/things.py`, '@router.post("/create")\nasync def create(): ...\n@router.get("/query/{agent_id}")\nasync def get(): ...\n');
  await put(`blocks-agents/${agent.routesDir}/old.py`, '@router.get("/x")\nasync def x(): ...\n');
  const routes = collectAgentsRoutes(join(root, "blocks-agents"));
  assert.equal(routes.length, 3);
  assert.ok(routes.some((route) => matches(route, "POST", ["collaboration", "completion"])));
  assert.equal(verifyEndpoints(join(root, "cli"), root).exitCode, 0);

  await put("cli/src/bad.ts", 'blocksRequest("/agents/v4/agents/create", { method: "PUT", body });\n');
  const bad = verifyEndpoints(join(root, "cli"), root);
  assert.equal(bad.exitCode, 1);
  assert.match(bad.stderr[0], /PUT \/agents\/v4\/agents\/create/);
});
