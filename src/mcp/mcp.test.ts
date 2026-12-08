import assert from "node:assert/strict";
import { test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { assertAuthorized, isTransient, RetriesExhaustedError, ToolAuthError, withRetry } from "./resilience";
import { generateFeedback, getPassage, scoreTranscript } from "./tools";
import { PASSAGES } from "../lib/passages";
import type { WordResult } from "../lib/alignment";

const noSleep = async () => {};
const httpError = (status: number) => Object.assign(new Error(`HTTP ${status}`), { status });

// ---------- resilience ----------
test("withRetry: retries transient errors then succeeds", async () => {
  let calls = 0;
  const result = await withRetry(
    async () => {
      calls++;
      if (calls < 3) throw httpError(503);
      return "ok";
    },
    { sleep: noSleep }
  );
  assert.equal(result, "ok");
  assert.equal(calls, 3);
});

test("withRetry: uses exponential backoff, capped", async () => {
  const delays: number[] = [];
  await assert.rejects(
    withRetry(async () => { throw httpError(429); }, {
      maxRetries: 4, baseDelayMs: 100, maxDelayMs: 500, sleep: async (ms) => { delays.push(ms); },
    }),
    RetriesExhaustedError
  );
  assert.deepEqual(delays, [100, 200, 400, 500]);
});

test("withRetry: does not retry permanent errors", async () => {
  let calls = 0;
  await assert.rejects(withRetry(async () => { calls++; throw httpError(401); }, { sleep: noSleep }), /HTTP 401/);
  assert.equal(calls, 1);
});

test("isTransient classification", () => {
  assert.equal(isTransient(httpError(429)), true);
  assert.equal(isTransient(httpError(500)), true);
  assert.equal(isTransient(httpError(400)), false);
  assert.equal(isTransient(Object.assign(new Error("x"), { code: "ECONNRESET" })), true);
});

test("assertAuthorized: fails closed", () => {
  assert.throws(() => assertAuthorized("a", undefined), ToolAuthError);
  assert.throws(() => assertAuthorized(undefined, "a"), ToolAuthError);
  assert.throws(() => assertAuthorized("wrong", "right"), ToolAuthError);
  assert.doesNotThrow(() => assertAuthorized("right", "right"));
});

// ---------- tools ----------
test("get_passage: valid and invalid ids", () => {
  assert.equal(getPassage(PASSAGES[0].id).id, PASSAGES[0].id);
  assert.throws(() => getPassage("nope"), /Unknown passage_id/);
});

test("score_transcript: exact reading scores higher than a bad one", () => {
  const p = PASSAGES[0];
  const perfect = scoreTranscript(p.id, p.text);
  const bad = scoreTranscript(p.id, "completely different words here");
  assert.equal(perfect.mistakes.length, 0);
  assert.ok(perfect.score.overall > bad.score.overall);
});

const mistake: WordResult = { expected: "thorough", actual: "through", type: "mispronounced", similarity: 0.5 };

function fakeClient(behaviour: (call: number) => unknown) {
  let call = 0;
  return {
    calls: () => call,
    client: {
      chat: { completions: { create: async () => behaviour(++call) } },
    } as never,
  };
}

test("generateFeedback: retries a 429 then returns LLM feedback", async () => {
  const f = fakeClient((n) => {
    if (n === 1) throw httpError(429);
    return { choices: [{ message: { content: JSON.stringify({ mistakes: [{ expected: "thorough", feedback: "Stress the first syllable." }] }) } }] };
  });
  const r = await generateFeedback([mistake], { client: f.client, retry: { sleep: noSleep } });
  assert.equal(r.source, "llm");
  assert.equal(r.retries, 1);
  assert.equal(r.feedback[0].feedback, "Stress the first syllable.");
});

test("generateFeedback: falls back to local feedback when retries are exhausted", async () => {
  const f = fakeClient(() => { throw httpError(503); });
  const r = await generateFeedback([mistake], { client: f.client, retry: { maxRetries: 2, sleep: noSleep } });
  assert.equal(r.source, "local_fallback");
  assert.equal(f.calls(), 3);
  assert.match(r.warning ?? "", /LLM unavailable/);
  assert.ok(r.feedback[0].feedback.length > 0);
});

test("generateFeedback: auth failure is not retried, degrades gracefully", async () => {
  const f = fakeClient(() => { throw httpError(401); });
  const r = await generateFeedback([mistake], { client: f.client, retry: { sleep: noSleep } });
  assert.equal(r.source, "local_fallback");
  assert.equal(f.calls(), 1);
});

test("generateFeedback: no client configured -> local fallback", async () => {
  const r = await generateFeedback([mistake], { client: null });
  assert.equal(r.source, "local_fallback");
});

// ---------- end-to-end over real MCP stdio ----------
async function connect(token: string | undefined) {
  const env: Record<string, string> = { ...(process.env as Record<string, string>) };
  delete env.GROQ_API_KEY; // keep the e2e test offline
  if (token) env.MCP_API_TOKEN = token; else delete env.MCP_API_TOKEN;
  const transport = new StdioClientTransport({ command: process.execPath, args: ["--import", "tsx", "src/mcp/server.ts"], env });
  const client = new Client({ name: "test", version: "0.0.0" });
  await client.connect(transport);
  return client;
}

test("e2e stdio: lists tools, enforces auth, returns passage and scores", async () => {
  const client = await connect("s3cret");
  try {
    const { tools } = await client.listTools();
    assert.deepEqual(tools.map((t) => t.name).sort(), ["get_feedback", "get_passage", "list_passages", "score_transcript"]);

    const denied = await client.callTool({ name: "get_passage", arguments: { token: "bad", passage_id: PASSAGES[0].id } });
    assert.equal(denied.isError, true);
    assert.match(JSON.stringify(denied.content), /UNAUTHORIZED/);

    const bad = await client.callTool({ name: "get_passage", arguments: { token: "s3cret", passage_id: "nope" } });
    assert.equal(bad.isError, true);
    assert.match(JSON.stringify(bad.content), /INVALID_INPUT/);

    const good = await client.callTool({ name: "get_passage", arguments: { token: "s3cret", passage_id: PASSAGES[0].id } });
    assert.notEqual(good.isError, true);
    assert.match(JSON.stringify(good.content), /Every morning/);

    const fb = await client.callTool({ name: "get_feedback", arguments: { token: "s3cret", passage_id: PASSAGES[0].id, transcript: "every evening I sleep" } });
    assert.notEqual(fb.isError, true);
    assert.match(JSON.stringify(fb.content), /local_fallback/);
  } finally {
    await client.close();
  }
});

test("e2e stdio: server without MCP_API_TOKEN rejects everything", async () => {
  const client = await connect(undefined);
  try {
    const r = await client.callTool({ name: "list_passages", arguments: { token: "anything" } });
    assert.equal(r.isError, true);
    assert.match(JSON.stringify(r.content), /UNAUTHORIZED/);
  } finally {
    await client.close();
  }
});
