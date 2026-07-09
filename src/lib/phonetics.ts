const PHONETIC_MAP: Record<string, string> = {
  thought: "thot",
  through: "thru",
  thorough: "thur-o",
  weather: "weth-er",
  temperature: "temp-er-a-chur",
  pronunciation: "pro-nun-see-ay-shun",
  consonant: "kon-suh-nunt",
  intonation: "in-tuh-nay-shun",
  rhythm: "rith-um",
  butterfly: "but-er-fly",
  meadow: "med-o",
  nourish: "nur-ish",
  challenge: "chal-enj",
  experienced: "ik-spir-ee-enst",
  everyday: "ev-ree-day",
};

export function normalizeWord(word: string): string {
  return word.toLowerCase().replace(/[^\w']/g, "");
}

export function levenshtein(a: string, b: string): number {
  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    Array(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

export function phoneticSimilarity(expected: string, actual: string): number {
  const e = normalizeWord(expected);
  const a = normalizeWord(actual);

  if (e === a) return 1;
  if (!e || !a) return 0;

  const maxLen = Math.max(e.length, a.length);
  const editDist = levenshtein(e, a);
  const charSim = 1 - editDist / maxLen;

  const ePhon = PHONETIC_MAP[e] ?? e;
  const aPhon = PHONETIC_MAP[a] ?? a;
  const phonDist = levenshtein(ePhon, aPhon);
  const phonSim = 1 - phonDist / Math.max(ePhon.length, aPhon.length);

  return Math.max(charSim, phonSim);
}

export function soundsSimilar(expected: string, actual: string): boolean {
  return phoneticSimilarity(expected, actual) >= 0.72;
}
