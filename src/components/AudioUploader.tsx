"use client";

import { useState, useRef, useCallback } from "react";
import {
  ALLOWED_MIME_TYPES,
  getAudioDurationFromFile,
  MAX_DURATION_SEC,
  MIN_DURATION_SEC,
  validateDuration,
  formatDuration,
} from "@/lib/audio";
import { CONSENT_TEXT } from "@/lib/dpdp";

interface AudioUploaderProps {
  onAnalyze: (file: File) => void;
  isLoading: boolean;
  consentGiven: boolean;
  onConsentChange: (value: boolean) => void;
}

export default function AudioUploader({
  onAnalyze,
  isLoading,
  consentGiven,
  onConsentChange,
}: AudioUploaderProps) {
  const [file, setFile] = useState<File | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleFile = useCallback(async (selected: File) => {
    setError(null);
    try {
      const dur = await getAudioDurationFromFile(selected);
      const validationError = validateDuration(dur);
      if (validationError) {
        setError(validationError);
        setFile(null);
        setDuration(null);
        return;
      }
      setFile(selected);
      setDuration(dur);
    } catch {
      setError("Could not read audio file. Try a different format.");
      setFile(null);
      setDuration(null);
    }
  }, []);

  const startRecording = async () => {
    if (!consentGiven) {
      setError("Please provide consent before recording.");
      return;
    }

    setError(null);
    chunksRef.current = [];

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream, { mimeType: "audio/webm" });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        const recorded = new File([blob], "recording.webm", { type: "audio/webm" });
        await handleFile(recorded);
        setIsRecording(false);
        setRecordingTime(0);
      };

      recorder.start(250);
      setIsRecording(true);
      setRecordingTime(0);

      timerRef.current = setInterval(() => {
        setRecordingTime((t) => {
          if (t + 1 >= MAX_DURATION_SEC) {
            stopRecording();
          }
          return t + 1;
        });
      }, 1000);
    } catch {
      setError("Microphone access denied. Please allow microphone access or upload a file.");
    }
  };

  const stopRecording = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    mediaRecorderRef.current?.stop();
  };

  return (
    <div className="space-y-4">
      <label className="flex items-start gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 cursor-pointer">
        <input
          type="checkbox"
          checked={consentGiven}
          onChange={(e) => onConsentChange(e.target.checked)}
          className="mt-1 h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
        />
        <span className="text-sm text-slate-600 leading-relaxed">{CONSENT_TEXT}</span>
      </label>

      <div className="flex flex-col sm:flex-row gap-3">
        <button
          type="button"
          onClick={isRecording ? stopRecording : startRecording}
          disabled={isLoading || !consentGiven}
          className={`flex-1 rounded-xl px-5 py-3 font-medium transition-colors ${
            isRecording
              ? "bg-red-500 hover:bg-red-600 text-white animate-pulse"
              : "bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
          }`}
        >
          {isRecording
            ? `Stop Recording (${formatDuration(recordingTime)})`
            : "Record Audio"}
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isLoading || !consentGiven}
          className="flex-1 rounded-xl border border-slate-300 bg-white px-5 py-3 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 transition-colors"
        >
          Upload File
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_MIME_TYPES.join(",")}
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
        }}
      />

      <p className="text-xs text-slate-500 text-center">
        Audio must be {MIN_DURATION_SEC}–{MAX_DURATION_SEC} seconds · English only
      </p>

      {isRecording && recordingTime < MIN_DURATION_SEC && (
        <p className="text-sm text-amber-600 text-center">
          Keep recording… minimum {MIN_DURATION_SEC}s required ({MIN_DURATION_SEC - recordingTime}s left)
        </p>
      )}

      {file && duration && !error && (
        <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">
          Ready: {file.name} ({formatDuration(duration)})
        </div>
      )}

      {error && (
        <div className="rounded-lg bg-red-50 border border-red-200 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {file && !error && (
        <button
          type="button"
          onClick={() => onAnalyze(file)}
          disabled={isLoading}
          className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-5 py-3.5 font-semibold disabled:opacity-50 transition-colors"
        >
          {isLoading ? "Analyzing pronunciation…" : "Analyze Pronunciation"}
        </button>
      )}
    </div>
  );
}
