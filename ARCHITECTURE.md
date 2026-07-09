# Pronunciation Coach — System Architecture


## Overview

Pronunciation Coach is a web application that lets users read a fixed English passage aloud, upload or record 30–45 seconds of audio, and receive a pronunciation score with word-level mistake highlights. The system is designed for ephemeral processing, DPDP compliance, and production-style separation of concerns.

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                        Browser (Client)                         │
│  ┌──────────────┐  ┌──────────────┐  ┌───────────────────────┐  │
│  │ Passage      │  │ Audio        │  │ Results Panel         │  │
│  │ Selector     │  │ Uploader     │  │ (score + highlights)  │  │
│  │              │  │ (record/file)│  │                       │  │
│  └──────┬───────┘  └──────┬───────┘  └───────────▲───────────┘  │
│         │                 │                       │              │
│         │    DPDP consent checkbox (required)     │              │
│         └─────────────────┼───────────────────────┘              │
│                           │ POST /api/analyze (multipart)        │
└───────────────────────────┼──────────────────────────────────────┘
                            ▼
┌─────────────────────────────────────────────────────────────────┐
│              Vercel Serverless (Next.js API Route)              │
│                                                                 │
│  1. Validate consent, file type, size, duration (30–45s)        │
│  2. Transcribe via Groq Whisper (verbose_json + word stamps)      │
│  3. Align transcribed words to expected passage (DP algorithm)  │
│  4. Score: accuracy + clarity + fluency                         │
│  5. Generate feedback (Llama 3.1 8B) for top mistakes           │
│  6. Return JSON → discard audio buffer (no persistence)        │
└───────────────────────────┬─────────────────────────────────────┘
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
     Groq Whisper Large v3 Turbo   Groq Llama 3.1 8B Instant
     (speech-to-text, free tier)   (pronunciation feedback, free tier)
```

## Components

| Component | Technology | Role |
|-----------|-----------|------|
| Frontend | Next.js 16, React, Tailwind CSS | Passage display, audio capture/upload, results UI |
| API | Next.js Route Handlers (`/api/analyze`) | Orchestration, validation, scoring |
| STT | Groq Whisper Large v3 Turbo | English transcription with word-level timestamps |
| Feedback LLM | Llama 3.1 8B Instant (Groq) | Short, actionable mistake explanations |
| Alignment | Custom DP word aligner | Maps expected passage words to transcribed words |
| Phonetics | Levenshtein + phonetic map | Near-miss detection for mispronunciation |
| Hosting | Vercel | Static frontend + serverless API |

## Model & API Choices

### Groq Whisper Large v3 Turbo (STT)
**Why:** OpenAI-compatible API with very low latency (Groq LPU inference) and support for `verbose_json` word-level timestamps, which the alignment step depends on. Alternatives considered:
- **OpenAI Whisper** — comparable quality; chose Groq for faster inference and a single provider for STT + LLM.
- **Azure Pronunciation Assessment** — more accurate for pronunciation specifically, but heavier account/region setup.
- **Browser Web Speech API** — inconsistent across browsers and no server-side word timestamps.
- **Local Whisper** — avoids third-party data transfer but too slow/heavy for serverless cold starts on Vercel.

### Llama 3.1 8B Instant via Groq (feedback)
**Why:** Fast inference (~500 TPS on Groq LPU hardware), good enough for short coaching tips, and keeps STT + LLM on one provider/key. Alternatives:
- **Rule-based only** — implemented as fallback; less nuanced for subtle vowel/stress errors.
- **GPT-4o-mini** — higher quality but adds a second provider; unnecessary for 20-word feedback strings.
- **Google Gemini** — viable alternative; chose Groq for lower latency and provider consolidation.

### Reference-passage approach
**Why:** Pronunciation scoring without a reference script is ill-defined. By providing a passage (~35s at natural pace), we can align expected vs. actual words and produce meaningful highlights. Free-form speech would only allow fluency/clarity scoring, not word-level correction.

## Scoring & Highlighting

### Alignment
A dynamic-programming aligner matches the expected passage token list against Whisper's word-level output. Operations: match, skip (omission), insert (extra word).

### Per-word classification
| Type | Condition |
|------|-----------|
| **Correct** | High phonetic similarity (≥0.95) and adequate confidence |
| **Mispronounced** | Recognizable attempt but wrong word transcribed |
| **Omitted** | Expected word not detected |
| **Inserted** | Extra word not in passage |
| **Unclear** | Low Whisper segment confidence |

### Score formula
```
Overall = 0.55 × Accuracy + 0.30 × Clarity + 0.15 × Fluency
```
- **Accuracy:** weighted by phonetic similarity per word
- **Clarity:** derived from Whisper `avg_logprob` per segment
- **Fluency:** penalizes inserted/extra words

### Highlighting
The passage text is rendered with color-coded spans: amber (mispronounced), red strikethrough (omitted), orange wavy underline (unclear). A detailed mistakes panel lists each error with LLM-generated coaching feedback.

## DPDP Compliance (Digital Personal Data Protection Act, 2023)

| Requirement | Implementation |
|-------------|----------------|
| **Consent** | Explicit checkbox before record/upload; consent version tracked |
| **Purpose limitation** | Audio used only for pronunciation analysis |
| **Storage** | No database; audio processed in-memory only |
| **Retention** | Discarded immediately after API response (< 60s) |
| **Data residency** | Disclosed in Privacy Notice; Groq Cloud may process in US |
| **Deletion** | `POST /api/delete-data` — acknowledges no stored data to delete |
| **Rights** | Privacy page documents access, erasure, grievance rights |
| **Children** | Notice states service not directed at under-18 without parental consent |

Voice recordings constitute personal data under DPDP. The architecture minimizes collection (no accounts, no logs of audio content) and eliminates retention risk by design.

## Trade-offs

| Decision | Trade-off |
|----------|-----------|
| Whisper vs. dedicated pronunciation API | Lower pronunciation-specific accuracy, but faster to ship and no Azure dependency |
| Reference passage vs. free speech | Less natural, but enables word-level scoring |
| Serverless on Vercel | Simple deploy; 60s function timeout limits very long processing |
| No audio persistence | Strong privacy posture; no historical progress tracking |
| Single provider (Groq) for STT + LLM | Simpler auth and ops; provider rate limits apply under heavy load |
| Llama feedback vs. GPT-4 | Slightly less nuanced tips; rule-based fallback if LLM fails |

## What I'd Build Next (One More Week)

1. **Azure or Speechace pronunciation API** — phoneme-level scoring for higher fidelity
2. **User accounts with opt-in progress history** — stored in India-region DB with explicit consent
3. **In-browser waveform + replay** — click highlighted word to hear that segment
4. **Custom passage input** — with validation that length fits 30–45s window
5. **Offline-capable PWA** — record locally, upload when online
6. **Rate limiting & abuse protection** — per-IP throttling on `/api/analyze`
7. **Audit logging** — metadata-only (timestamp, duration, score) without audio, for product analytics
