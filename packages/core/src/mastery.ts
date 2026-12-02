export const START_RATING = 1000;

/** Obtížnost úlohy z korpusu (1–4) → rating úlohy. */
export function itemRating(difficulty: number | null | undefined): number {
  const d = Math.min(4, Math.max(1, difficulty ?? 2));
  return 850 + 100 * d; // 950 … 1250
}

export function expectedScore(studentRating: number, difficulty: number | null | undefined): number {
  return 1 / (1 + 10 ** ((itemRating(difficulty) - studentRating) / 400));
}

/**
 * Výsledek pokusu pro mastery: správně bez pomoci = 1, správně s nápovědou = 0.6,
 * správně po vysvětlení = 0.3 (spíš opakování než důkaz), špatně = 0.
 */
export function outcomeScore(isCorrect: boolean, helpUsed: "none" | "hint" | "explanation" | "tutor"): number {
  if (!isCorrect) return 0;
  return helpUsed === "none" ? 1 : helpUsed === "hint" ? 0.6 : 0.3;
}

export function updateRating(rating: number, nAttempts: number, difficulty: number | null | undefined, score: number): number {
  const k = nAttempts < 5 ? 48 : 24;
  return rating + k * (score - expectedScore(rating, difficulty));
}

/** Úroveň 0–5 pro UI. 0 = ještě nezkoušeno. */
export function masteryLevel(rating: number, nAttempts: number): number {
  if (nAttempts === 0) return 0;
  return Math.min(5, Math.max(1, Math.floor((rating - 850) / 100) + 1));
}

/** Pravděpodobnost, že žák úlohu dá (pro odhad bodů). */
export function pCorrect(rating: number | undefined, difficulty: number | null | undefined): number {
  return expectedScore(rating ?? START_RATING, difficulty);
}
