import type { WordResult } from "./alignment";

export interface ScoreBreakdown {
  overall: number;
  accuracy: number;
  clarity: number;
  fluency: number;
  correctWords: number;
  totalWords: number;
  mistakes: number;
}

export function computeScore(results: WordResult[]): ScoreBreakdown {
  const expectedResults = results.filter((r) => r.expected !== null);
  const totalWords = expectedResults.length;

  if (totalWords === 0) {
    return {
      overall: 0,
      accuracy: 0,
      clarity: 0,
      fluency: 0,
      correctWords: 0,
      totalWords: 0,
      mistakes: 0,
    };
  }

  let accuracyPoints = 0;
  let clarityPoints = 0;
  let correctWords = 0;

  for (const r of expectedResults) {
    if (r.type === "correct") {
      accuracyPoints += 1;
      clarityPoints += r.confidence ?? 0.9;
      correctWords++;
    } else if (r.type === "mispronounced") {
      accuracyPoints += r.similarity * 0.6;
      clarityPoints += (r.confidence ?? 0.5) * r.similarity;
    } else if (r.type === "unclear") {
      accuracyPoints += r.similarity * 0.3;
      clarityPoints += (r.confidence ?? 0.3) * 0.5;
    }
  }

  const inserted = results.filter((r) => r.type === "inserted").length;
  const fluencyPenalty = Math.min(inserted * 0.05, 0.2);

  const accuracy = Math.round((accuracyPoints / totalWords) * 100);
  const clarity = Math.round((clarityPoints / totalWords) * 100);
  const fluency = Math.round((1 - fluencyPenalty) * 100);

  const overall = Math.round(
    accuracy * 0.55 + clarity * 0.3 + fluency * 0.15
  );

  const mistakes = results.filter(
    (r) => r.type !== "correct" && r.type !== "inserted"
  ).length;

  return {
    overall: Math.min(100, Math.max(0, overall)),
    accuracy,
    clarity,
    fluency,
    correctWords,
    totalWords,
    mistakes,
  };
}

export function scoreLabel(score: number): string {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 60) return "Fair";
  if (score >= 40) return "Needs Work";
  return "Keep Practicing";
}

export function scoreColor(score: number): string {
  if (score >= 90) return "text-emerald-600";
  if (score >= 75) return "text-green-600";
  if (score >= 60) return "text-amber-600";
  if (score >= 40) return "text-orange-600";
  return "text-red-600";
}
