import { normalizeWord, phoneticSimilarity, soundsSimilar } from "./phonetics";

export type MistakeType =
  | "correct"
  | "mispronounced"
  | "omitted"
  | "inserted"
  | "unclear";

export interface WordResult {
  expected: string | null;
  actual: string | null;
  type: MistakeType;
  similarity: number;
  confidence?: number;
  start?: number;
  end?: number;
  feedback?: string;
}

export interface TranscribedWord {
  word: string;
  start: number;
  end: number;
  confidence?: number;
}

interface AlignmentCell {
  score: number;
  path: "match" | "skip_expected" | "skip_actual";
}

export function alignWords(
  expected: string[],
  actual: TranscribedWord[]
): WordResult[] {
  const m = expected.length;
  const n = actual.length;

  const dp: AlignmentCell[][] = Array.from({ length: m + 1 }, () =>
    Array(n + 1).fill(null).map(() => ({ score: 0, path: "match" as const }))
  );

  for (let i = 1; i <= m; i++) {
    dp[i][0] = { score: i, path: "skip_expected" };
  }
  for (let j = 1; j <= n; j++) {
    dp[0][j] = { score: j, path: "skip_actual" };
  }

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const exp = normalizeWord(expected[i - 1]);
      const act = normalizeWord(actual[j - 1].word);
      const sim = phoneticSimilarity(exp, act);
      const matchCost = 1 - sim;
      const match = dp[i - 1][j - 1].score + matchCost;
      const skipExp = dp[i - 1][j].score + 1;
      const skipAct = dp[i][j - 1].score + 0.5;

      if (match <= skipExp && match <= skipAct) {
        dp[i][j] = { score: match, path: "match" };
      } else if (skipExp <= skipAct) {
        dp[i][j] = { score: skipExp, path: "skip_expected" };
      } else {
        dp[i][j] = { score: skipAct, path: "skip_actual" };
      }
    }
  }

  const results: WordResult[] = [];
  let i = m;
  let j = n;

  while (i > 0 || j > 0) {
    const cell = dp[i][j];

    if (cell.path === "match" && i > 0 && j > 0) {
      const expWord = expected[i - 1];
      const actWord = actual[j - 1];
      const sim = phoneticSimilarity(expWord, actWord.word);
      const conf = actWord.confidence ?? 1;

      let type: MistakeType = "correct";
      if (sim >= 0.95 && conf >= 0.5) {
        type = "correct";
      } else if (conf < 0.35) {
        type = "unclear";
      } else if (sim >= 0.72) {
        type = "mispronounced";
      } else {
        type = "mispronounced";
      }

      results.unshift({
        expected: expWord,
        actual: actWord.word,
        type,
        similarity: sim,
        confidence: conf,
        start: actWord.start,
        end: actWord.end,
      });
      i--;
      j--;
    } else if (cell.path === "skip_expected" && i > 0) {
      results.unshift({
        expected: expected[i - 1],
        actual: null,
        type: "omitted",
        similarity: 0,
      });
      i--;
    } else if (j > 0) {
      results.unshift({
        expected: null,
        actual: actual[j - 1].word,
        type: "inserted",
        similarity: 0,
        confidence: actual[j - 1].confidence,
        start: actual[j - 1].start,
        end: actual[j - 1].end,
      });
      j--;
    } else {
      break;
    }
  }

  return results;
}

export function generateLocalFeedback(result: WordResult): string {
  if (result.type === "correct") return "";
  if (result.type === "omitted") {
    return `"${result.expected}" was not detected in your recording. Try speaking it more clearly.`;
  }
  if (result.type === "inserted") {
    return `Extra word "${result.actual}" detected. Stay aligned with the passage text.`;
  }
  if (result.type === "unclear") {
    return `"${result.expected}" was hard to understand. Speak louder and enunciate each syllable.`;
  }
  if (result.expected && result.actual) {
    if (soundsSimilar(result.expected, result.actual)) {
      return `"${result.expected}" sounded like "${result.actual}". Focus on vowel sounds and word stress.`;
    }
    return `"${result.expected}" was pronounced as "${result.actual}". Check consonant clusters and ending sounds.`;
  }
  return "Pronunciation needs improvement on this segment.";
}
