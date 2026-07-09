"use client";

import type { WordResult } from "@/lib/alignment";
import type { ScoreBreakdown } from "@/lib/scoring";
import { scoreColor, scoreLabel } from "@/lib/scoring";

interface ResultsPanelProps {
  score: ScoreBreakdown;
  results: WordResult[];
  transcription: string;
  passageTitle: string;
  onReset: () => void;
}

function MistakeBadge({ type }: { type: WordResult["type"] }) {
  const styles: Record<WordResult["type"], string> = {
    correct: "bg-emerald-100 text-emerald-800",
    mispronounced: "bg-amber-100 text-amber-800",
    omitted: "bg-red-100 text-red-800",
    inserted: "bg-purple-100 text-purple-800",
    unclear: "bg-orange-100 text-orange-800",
  };

  const labels: Record<WordResult["type"], string> = {
    correct: "Correct",
    mispronounced: "Mispronounced",
    omitted: "Omitted",
    inserted: "Extra",
    unclear: "Unclear",
  };

  return (
    <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${styles[type]}`}>
      {labels[type]}
    </span>
  );
}

export default function ResultsPanel({
  score,
  results,
  transcription,
  passageTitle,
  onReset,
}: ResultsPanelProps) {
  const mistakes = results.filter((r) => r.type !== "correct");

  return (
    <div className="space-y-6">
      <div className="text-center">
        <p className="text-sm text-slate-500 uppercase tracking-wide font-medium">
          Pronunciation Score
        </p>
        <p className={`text-6xl font-bold mt-1 ${scoreColor(score.overall)}`}>
          {score.overall}
        </p>
        <p className="text-lg font-medium text-slate-700 mt-1">
          {scoreLabel(score.overall)}
        </p>
        <p className="text-sm text-slate-500 mt-1">
          {score.correctWords}/{score.totalWords} words correct · {passageTitle}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { label: "Accuracy", value: score.accuracy },
          { label: "Clarity", value: score.clarity },
          { label: "Fluency", value: score.fluency },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-center"
          >
            <p className="text-xs text-slate-500">{item.label}</p>
            <p className="text-xl font-bold text-slate-800">{item.value}%</p>
          </div>
        ))}
      </div>

      <div>
        <h3 className="font-semibold text-slate-900 mb-3">Passage with highlights</h3>
        <div className="rounded-xl border border-slate-200 bg-white p-4 leading-loose text-lg">
          {results
            .filter((r) => r.expected)
            .map((r, i) => {
              const highlight =
                r.type === "correct"
                  ? ""
                  : r.type === "omitted"
                    ? "bg-red-200 line-through decoration-red-500"
                    : r.type === "unclear"
                      ? "bg-orange-200 underline decoration-wavy decoration-orange-500"
                      : "bg-amber-200 underline decoration-amber-500";

              return (
                <span
                  key={i}
                  className={`${highlight} ${highlight ? "rounded px-0.5" : ""}`}
                  title={r.feedback}
                >
                  {r.expected}{" "}
                </span>
              );
            })}
        </div>
        <div className="flex flex-wrap gap-3 mt-3 text-xs text-slate-500">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-amber-200" /> Mispronounced
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-red-200" /> Omitted
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded bg-orange-200" /> Unclear
          </span>
        </div>
      </div>

      {mistakes.length > 0 && (
        <div>
          <h3 className="font-semibold text-slate-900 mb-3">
            Mistakes ({mistakes.length})
          </h3>
          <div className="space-y-3">
            {mistakes.map((m, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-center gap-2 mb-1">
                  <MistakeBadge type={m.type} />
                  {m.expected && (
                    <span className="font-medium text-slate-900">
                      {m.expected}
                      {m.actual && m.type !== "omitted" && (
                        <span className="text-slate-500 font-normal">
                          {" → "}&quot;{m.actual}&quot;
                        </span>
                      )}
                    </span>
                  )}
                </div>
                {m.feedback && (
                  <p className="text-sm text-slate-600">{m.feedback}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <details className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">
          Raw transcription
        </summary>
        <p className="mt-2 text-sm text-slate-600 italic">{transcription}</p>
      </details>

      <button
        type="button"
        onClick={onReset}
        className="w-full rounded-xl border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700 hover:bg-slate-50 transition-colors"
      >
        Try Another Recording
      </button>
    </div>
  );
}
