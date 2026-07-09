export interface Passage {
  id: string;
  title: string;
  text: string;
  estimatedSeconds: number;
  wordCount: number;
}

export const PASSAGES: Passage[] = [
  {
    id: "morning-routine",
    title: "Morning Routine",
    text: "Every morning I wake up early, stretch my arms, and drink a glass of water before breakfast. I enjoy listening to the birds singing outside my window while the sunlight slowly fills the room. Starting the day with calm habits helps me feel focused and ready for whatever challenges may come.",
    estimatedSeconds: 35,
    wordCount: 52,
  },
  {
    id: "weather-spring",
    title: "Spring Weather",
    text: "The weather changes quickly during spring, bringing warmer temperatures and gentle breezes across the meadows. Farmers watch the skies carefully, hoping for rain that nourishes their crops without flooding the fields. Children play outside, laughing as they chase butterflies through gardens filled with colorful flowers and fresh green leaves.",
    estimatedSeconds: 38,
    wordCount: 54,
  },
  {
    id: "pronunciation-practice",
    title: "Pronunciation Practice",
    text: "Practice clear pronunciation of every vowel sound and consonant cluster in English. Words like thought, through, and thorough challenge even experienced speakers. Focus on rhythm, stress, and intonation patterns that make your speech natural and easy for others to understand during everyday conversations at work or school.",
    estimatedSeconds: 36,
    wordCount: 50,
  },
];

export function getPassageById(id: string): Passage | undefined {
  return PASSAGES.find((p) => p.id === id);
}

export function tokenizePassage(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\w\s']/g, "")
    .split(/\s+/)
    .filter(Boolean);
}
