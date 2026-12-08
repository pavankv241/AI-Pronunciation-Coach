/**
 * Tool handlers for the MCP layer. Pure functions over the app's existing
 * domain logic (passages, alignment, scoring, Groq feedback) so they can be
 * unit-tested without starting an MCP transport.
 */
import { alignWords, generateLocalFeedback, type TranscribedWord, type WordResult } from "../lib/alignment";
import { FEEDBACK_MODEL, getGroqClient } from "../lib/groq";
import { getPassageById, PASSAGES, tokenizePassage } from "../lib/passages";
import { computeScore, type ScoreBreakdown } from "../lib/scoring";
import { ToolInputError, withRetry, type RetryOptions } from "./resilience";

export function listPassages() {
  return PASSAGES.map(({ id, title, estimatedSeconds, wordCount }) => ({
    id,
    title,
    estimatedSeconds,
    wordCount,
  }));
}

export function getPassage(passageId: string) {
  const passage = getPassageById(passageId);
  if (!passage) {
    const valid = PASSAGES.map((p) => p.id).join(", ");
    throw new ToolInputError(`Unknown passage_id "${passageId}". Valid ids: ${valid}`);
  }
  return passage;
}

export interface ScoreResult {
  passageId: string;
  score: ScoreBreakdown;
  mistakes: WordResult[];
}

/** Align a transcript against a passage and score it (no audio, no network). */
export function scoreTranscript(passageId: string, transcript: string): ScoreResult {
  const passage = getPassage(passageId);
  const words = transcript.split(/\s+/).filter(Boolean);
  if (words.length === 0) throw new ToolInputError("transcript is empty");

  // Plain text carries no timings: space words evenly (alignment only needs order).
  const actual: TranscribedWord[] = words.map((word, i) => ({
    word,
    start: i,
    end: i + 1,
  }));
  const results = alignWords(tokenizePassage(passage.text), actual);
  return {
    passageId,
    score: computeScore(results),
    mistakes: results.filter((r) => r.type !== "correct"),
  };
}

export interface FeedbackResult {
  source: "llm" | "local_fallback";
  retries: number;
  feedback: Array<{ expected: string | null; feedback: string }>;
  warning?: string;
}

type ChatClient = Pick<NonNullable<ReturnType<typeof getGroqClient>>, "chat">;

/**
 * Coaching feedback for a list of mistakes. Calls the LLM with retry/backoff
 * on transient failures; if retries are exhausted, auth fails or the client is
 * missing, degrades to deterministic local feedback instead of erroring.
 */
export async function generateFeedback(
  mistakes: WordResult[],
  deps: { client?: ChatClient | null; retry?: RetryOptions } = {}
): Promise<FeedbackResult> {
  const local = (warning?: string, retries = 0): FeedbackResult => ({
    source: "local_fallback",
    retries,
    feedback: mistakes.map((m) => ({ expected: m.expected, feedback: generateLocalFeedback(m) })),
    ...(warning ? { warning } : {}),
  });

  if (mistakes.length === 0) return { source: "llm", retries: 0, feedback: [] };
  const client = deps.client === undefined ? getGroqClient() : deps.client;
  if (!client) return local("GROQ_API_KEY not set; used local feedback");

  const prompt = `You are an English pronunciation coach. For each mistake, write ONE short sentence (max 20 words) on what went wrong and how to fix it.
Return valid JSON only: {"mistakes":[{"expected":"word","feedback":"tip"}]}

Mistakes:
${mistakes
  .slice(0, 8)
  .map((m) => `- Expected "${m.expected}", heard "${m.actual ?? "nothing"}", type: ${m.type}`)
  .join("\n")}`;

  let retries = 0;
  try {
    const completion = await withRetry(
      () =>
        client.chat.completions.create({
          model: FEEDBACK_MODEL,
          messages: [{ role: "user", content: prompt }],
          response_format: { type: "json_object" },
          temperature: 0.3,
          max_tokens: 500,
        }),
      { ...deps.retry, onRetry: (a, d, e) => { retries = a; deps.retry?.onRetry?.(a, d, e); } }
    );
    const parsed = JSON.parse(completion.choices[0]?.message?.content ?? "{}") as {
      mistakes?: Array<{ expected: string; feedback: string }>;
    };
    const tips = parsed.mistakes ?? [];
    return {
      source: "llm",
      retries,
      feedback: mistakes.map((m) => ({
        expected: m.expected,
        feedback:
          tips.find((t) => t.expected?.toLowerCase() === m.expected?.toLowerCase())?.feedback ??
          generateLocalFeedback(m),
      })),
    };
  } catch (err) {
    return local(`LLM unavailable (${err instanceof Error ? err.message : "unknown error"}); used local feedback`, retries);
  }
}
