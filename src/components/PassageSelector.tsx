"use client";

import type { Passage } from "@/lib/passages";

interface PassageSelectorProps {
  passages: Passage[];
  selectedId: string;
  onSelect: (id: string) => void;
}

export default function PassageSelector({
  passages,
  selectedId,
  onSelect,
}: PassageSelectorProps) {
  const selected = passages.find((p) => p.id === selectedId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {passages.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => onSelect(p.id)}
            className={`rounded-full px-4 py-2 text-sm font-medium transition-colors ${
              selectedId === p.id
                ? "bg-indigo-600 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            {p.title}
          </button>
        ))}
      </div>

      {selected && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-slate-900">{selected.title}</h3>
            <span className="text-xs text-slate-500">
              ~{selected.estimatedSeconds}s · {selected.wordCount} words
            </span>
          </div>
          <p className="text-slate-700 leading-relaxed text-lg">{selected.text}</p>
          <p className="mt-3 text-sm text-indigo-600 font-medium">
            Read this passage aloud, then record or upload your speech.
          </p>
        </div>
      )}
    </div>
  );
}
