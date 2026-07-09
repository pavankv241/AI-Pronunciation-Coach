"use client";

import { useState } from "react";
import AudioUploader from "@/components/AudioUploader";
import PassageSelector from "@/components/PassageSelector";
import ResultsPanel from "@/components/ResultsPanel";
import { PASSAGES } from "@/lib/passages";
import type { WordResult } from "@/lib/alignment";
import type { ScoreBreakdown } from "@/lib/scoring";

interface AnalysisResult {
  score: ScoreBreakdown;
  results: WordResult[];
  transcription: string;
  passage: { id: string; title: string };
}

export default function Home() {
  const [passageId, setPassageId] = useState(PASSAGES[0].id);
  const [consentGiven, setConsentGiven] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);

  const handleAnalyze = async (file: File) => {
    setIsLoading(true);
    setError(null);

    const formData = new FormData();
    formData.append("audio", file);
    formData.append("passageId", passageId);
    formData.append("consent", String(consentGiven));

    try {
      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Analysis failed.");
      }

      setAnalysis(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="flex-1">
      <header className="border-b border-slate-200 bg-white">
        <div className="max-w-3xl mx-auto px-4 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Pronunciation Coach
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              AI-powered English pronunciation feedback
            </p>
          </div>
          <a
            href="/privacy"
            className="text-sm text-indigo-600 hover:text-indigo-800 font-medium"
          >
            Privacy
          </a>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 py-8">
        {!analysis ? (
          <div className="space-y-8">
            <section>
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                1. Choose a passage to read
              </h2>
              <PassageSelector
                passages={PASSAGES}
                selectedId={passageId}
                onSelect={setPassageId}
              />
            </section>

            <section>
              <h2 className="text-lg font-semibold text-slate-900 mb-4">
                2. Record or upload your speech
              </h2>
              <AudioUploader
                onAnalyze={handleAnalyze}
                isLoading={isLoading}
                consentGiven={consentGiven}
                onConsentChange={setConsentGiven}
              />
            </section>

            {error && (
              <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-red-700">
                {error}
              </div>
            )}

            {isLoading && (
              <div className="text-center py-8">
                <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent" />
                <p className="mt-3 text-slate-600">
                  Transcribing and analyzing your pronunciation…
                </p>
              </div>
            )}
          </div>
        ) : (
          <ResultsPanel
            score={analysis.score}
            results={analysis.results}
            transcription={analysis.transcription}
            passageTitle={analysis.passage.title}
            onReset={() => {
              setAnalysis(null);
              setError(null);
            }}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 bg-slate-50 mt-auto">
        <div className="max-w-3xl mx-auto px-4 py-4 text-xs text-slate-500 flex justify-between">
          <span>DPDP-compliant · Ephemeral processing · No audio stored</span>
          <a href="/privacy" className="hover:text-indigo-600">
            Privacy Notice
          </a>
        </div>
      </footer>
    </main>
  );
}
