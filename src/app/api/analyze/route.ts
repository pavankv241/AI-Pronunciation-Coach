import { NextRequest, NextResponse } from "next/server";
import { parseBuffer } from "music-metadata";
import {
  alignWords,
  generateLocalFeedback,
  type TranscribedWord,
  type WordResult,
} from "@/lib/alignment";
import {
  ALLOWED_MIME_TYPES,
  MAX_FILE_SIZE_MB,
  validateDuration,
} from "@/lib/audio";
import { FEEDBACK_MODEL, getGroqClient, WHISPER_MODEL } from "@/lib/groq";
import { getPassageById, tokenizePassage } from "@/lib/passages";
import { computeScore } from "@/lib/scoring";

export const runtime = "nodejs";
export const maxDuration = 60;

async function enrichWithLLMFeedback(
  mistakes: WordResult[]
): Promise<WordResult[]> {
  const groq = getGroqClient();
  if (!groq || mistakes.length === 0) {
    return mistakes.map((m) => ({
      ...m,
      feedback: m.feedback ?? generateLocalFeedback(m),
    }));
  }

  const topMistakes = mistakes.slice(0, 8);
  const prompt = `You are an English pronunciation coach. For each mistake below, write ONE short sentence (max 20 words) explaining what likely went wrong and how to fix it.

Return valid JSON only in this shape:
{"mistakes":[{"expected":"word","feedback":"tip"}]}

Mistakes:
${topMistakes
  .map(
    (m) =>
      `- Expected "${m.expected}", heard "${m.actual ?? "nothing"}", type: ${m.type}`
  )
  .join("\n")}`;

  try {
    const completion = await groq.chat.completions.create({
      model: FEEDBACK_MODEL,
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      temperature: 0.3,
      max_tokens: 500,
    });

    const content = completion.choices[0]?.message?.content;
    if (content) {
      const parsed = JSON.parse(content) as {
        mistakes?: Array<{ expected: string; feedback: string }>;
        feedback?: Array<{ expected: string; feedback: string }>;
      };
      const feedbackList = parsed.mistakes ?? parsed.feedback ?? [];

      return mistakes.map((m) => {
        const match = feedbackList.find(
          (f) => f.expected?.toLowerCase() === m.expected?.toLowerCase()
        );
        return {
          ...m,
          feedback: match?.feedback ?? generateLocalFeedback(m),
        };
      });
    }
  } catch {
    // Fall back to local feedback
  }

  return mistakes.map((m) => ({
    ...m,
    feedback: generateLocalFeedback(m),
  }));
}

export async function POST(request: NextRequest) {
  try {
    if (!process.env.GROQ_API_KEY) {
      return NextResponse.json(
        {
          error:
            "Server configuration error: GROQ_API_KEY not set. Get a free key at console.groq.com",
        },
        { status: 500 }
      );
    }

    const groq = getGroqClient();
    if (!groq) {
      return NextResponse.json(
        { error: "Server configuration error." },
        { status: 500 }
      );
    }

    const formData = await request.formData();
    const file = formData.get("audio") as File | null;
    const passageId = formData.get("passageId") as string | null;
    const consentGiven = formData.get("consent") === "true";

    if (!consentGiven) {
      return NextResponse.json(
        { error: "Consent is required before uploading audio (DPDP compliance)." },
        { status: 400 }
      );
    }

    if (!file) {
      return NextResponse.json({ error: "No audio file provided." }, { status: 400 });
    }

    if (!passageId) {
      return NextResponse.json({ error: "No passage selected." }, { status: 400 });
    }

    const passage = getPassageById(passageId);
    if (!passage) {
      return NextResponse.json({ error: "Invalid passage." }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
      return NextResponse.json(
        { error: `File too large. Maximum size is ${MAX_FILE_SIZE_MB}MB.` },
        { status: 400 }
      );
    }

    const mimeType = file.type || "audio/webm";
    if (!ALLOWED_MIME_TYPES.some((t) => mimeType.includes(t.split("/")[1]))) {
      return NextResponse.json(
        { error: "Unsupported audio format. Use WAV, MP3, M4A, OGG, or WebM." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());

    // Try to read duration from the container header. MediaRecorder WebM/Ogg
    // blobs often omit duration, so treat a missing/invalid value as "unknown"
    // and fall back to Whisper's timestamps after transcription.
    let headerDuration = 0;
    try {
      const metadata = await parseBuffer(buffer, { mimeType });
      headerDuration = metadata.format.duration ?? 0;
    } catch {
      headerDuration = 0;
    }

    if (Number.isFinite(headerDuration) && headerDuration > 0) {
      const durationError = validateDuration(headerDuration);
      if (durationError) {
        return NextResponse.json({ error: durationError }, { status: 400 });
      }
    }

    const audioFile = new File([buffer], file.name || "recording.webm", {
      type: mimeType,
    });

    const transcription = await groq.audio.transcriptions.create({
      file: audioFile,
      model: WHISPER_MODEL,
      language: "en",
      response_format: "verbose_json",
      timestamp_granularities: ["word", "segment"],
    });

    // Whisper may report the language as an ISO code ("en") or full name
    // ("english"); accept both. Only reject when a clearly non-English
    // language is detected.
    const detectedLang = (transcription.language ?? "").toLowerCase().trim();
    const isEnglish =
      detectedLang === "" || detectedLang === "en" || detectedLang === "english";
    if (!isEnglish) {
      return NextResponse.json(
        {
          error: `Only English speech is supported (detected: ${transcription.language}). Please record in English.`,
        },
        { status: 400 }
      );
    }

    // Derive the authoritative duration from Whisper timestamps when the
    // container header didn't provide one (typical for recorded WebM).
    const transcriptDuration =
      transcription.duration ??
      transcription.segments?.[transcription.segments.length - 1]?.end ??
      transcription.words?.[transcription.words.length - 1]?.end ??
      0;

    const effectiveDuration =
      Number.isFinite(headerDuration) && headerDuration > 0
        ? headerDuration
        : transcriptDuration;

    if (Number.isFinite(effectiveDuration) && effectiveDuration > 0) {
      const durationError = validateDuration(effectiveDuration);
      if (durationError) {
        return NextResponse.json({ error: durationError }, { status: 400 });
      }
    }

    const expectedWords = tokenizePassage(passage.text);

    const transcribedWords: TranscribedWord[] = (
      transcription.words ?? []
    ).map((w) => {
      const segment = transcription.segments?.find(
        (s) => w.start >= s.start && w.end <= s.end
      );
      const avgLogprob = segment?.avg_logprob ?? -0.5;
      const confidence = Math.min(1, Math.max(0, 1 + avgLogprob));

      return {
        word: w.word,
        start: w.start,
        end: w.end,
        confidence,
      };
    });

    const alignment = alignWords(expectedWords, transcribedWords);
    const score = computeScore(alignment);

    const mistakes = alignment.filter((r) => r.type !== "correct");
    const enrichedMistakes = await enrichWithLLMFeedback(mistakes);

    const feedbackMap = new Map(
      enrichedMistakes.map((m) => [
        `${m.expected}-${m.actual}-${m.type}`,
        m.feedback,
      ])
    );

    const results = alignment.map((r) => ({
      ...r,
      feedback:
        r.type === "correct"
          ? undefined
          : feedbackMap.get(`${r.expected}-${r.actual}-${r.type}`) ??
            generateLocalFeedback(r),
    }));

    return NextResponse.json({
      score,
      results,
      transcription: transcription.text,
      duration: effectiveDuration,
      passage: { id: passage.id, title: passage.title },
      processedAt: new Date().toISOString(),
      dataHandling: {
        stored: false,
        retention: "ephemeral",
        deletedAfter: "immediate",
      },
    });
  } catch (error) {
    console.error("Analysis error:", error);
    const message =
      error instanceof Error ? error.message : "Analysis failed. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
