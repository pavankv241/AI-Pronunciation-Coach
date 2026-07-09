import OpenAI from "openai";

export const GROQ_BASE_URL = "https://api.groq.com/openai/v1";
export const WHISPER_MODEL = "whisper-large-v3-turbo";
export const FEEDBACK_MODEL = "llama-3.1-8b-instant";

export function getGroqClient(): OpenAI | null {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return null;

  return new OpenAI({
    apiKey,
    baseURL: GROQ_BASE_URL,
  });
}
