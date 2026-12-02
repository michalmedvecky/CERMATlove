// Deterministické hodnocení (AGENTS.md pravidlo 3). Žádná síť, žádné LLM, žádné domýšlení.
// Podporuje přesně ta pravidla grading.scoreRule, která jsou ve schváleném korpusu.
// Neznámé pravidlo = výjimka, nikdy tichý fallback.

export const SUPPORTED_SCORE_RULES = [
  "single_choice_exact_key_1_point",
  "single_choice_exact_key_2_points",
  "numeric_exact_1_point",
] as const;
export type ScoreRule = (typeof SUPPORTED_SCORE_RULES)[number];

/** Normalizace, kterou korpus deklaruje u číselných odpovědí. Jiný text politiky = nepodporováno. */
export const NUMERIC_NORMALIZATION_POLICY =
  "Trim outer whitespace; collapse internal whitespace; case-fold unit text. Accept only reviewed exact strings after this normalization. No arithmetic expressions, alternate units or fuzzy equivalence.";
export const CHOICE_NORMALIZATION_POLICY = "exact reviewed option/vector";

/** Podmnožina item_grading, kterou hodnocení potřebuje. */
export interface GradingKey {
  scoreRule: string;
  canonicalAnswer: string | null;
  acceptedInputs: string[] | null;
  normalizationPolicy: string | null;
  itemMaxPoints: number | null;
}

export interface GradeResult {
  isCorrect: boolean;
  points: number;
  maxPoints: number;
  feedbackCode: "correct" | "incorrect" | "empty";
}

export class UnsupportedGradingError extends Error {}

export function isSupportedScoreRule(rule: string): rule is ScoreRule {
  return (SUPPORTED_SCORE_RULES as readonly string[]).includes(rule);
}

/** Trim, collapse internal whitespace, case-fold. Nic víc (žádné převody čárky na tečku atd.). */
export function normalizeNumericInput(s: string): string {
  return s.trim().replace(/\s+/g, " ").toLocaleLowerCase("cs-CZ");
}

/** Ověří, že klíč je hodnotitelný. Volá importér; selhání = položka se neimportuje. */
export function assertGradable(key: GradingKey): asserts key is GradingKey & { itemMaxPoints: number } {
  if (!isSupportedScoreRule(key.scoreRule)) throw new UnsupportedGradingError(`unsupported scoreRule: ${key.scoreRule}`);
  if (typeof key.itemMaxPoints !== "number" || key.itemMaxPoints <= 0) throw new UnsupportedGradingError("missing itemMaxPoints");
  const expectedMax = key.scoreRule === "single_choice_exact_key_2_points" ? 2 : 1;
  if (key.itemMaxPoints !== expectedMax) throw new UnsupportedGradingError(`itemMaxPoints ${key.itemMaxPoints} != ${expectedMax} for ${key.scoreRule}`);
  if (key.scoreRule === "numeric_exact_1_point") {
    if (key.normalizationPolicy !== NUMERIC_NORMALIZATION_POLICY) throw new UnsupportedGradingError("unknown numeric normalizationPolicy");
    if (!Array.isArray(key.acceptedInputs) || key.acceptedInputs.length === 0) throw new UnsupportedGradingError("numeric item without acceptedInputs");
  } else {
    if (key.normalizationPolicy !== CHOICE_NORMALIZATION_POLICY) throw new UnsupportedGradingError("unknown choice normalizationPolicy");
    if (!key.canonicalAnswer || !/^[A-E]$/.test(key.canonicalAnswer)) throw new UnsupportedGradingError("choice item without single A–E key");
  }
}

export function grade(key: GradingKey, answer: string | null | undefined): GradeResult {
  assertGradable(key);
  const maxPoints = key.itemMaxPoints;
  if (answer == null || answer.trim() === "") return { isCorrect: false, points: 0, maxPoints, feedbackCode: "empty" };

  let ok: boolean;
  if (key.scoreRule === "numeric_exact_1_point") {
    const a = normalizeNumericInput(answer);
    ok = key.acceptedInputs!.some((acc) => normalizeNumericInput(acc) === a);
  } else {
    // Volba z tlačítek: přesné ID volby. Žádné „a)“ ani malá písmena se netolerují, UI posílá ID.
    ok = answer === key.canonicalAnswer;
  }
  return ok
    ? { isCorrect: true, points: maxPoints, maxPoints, feedbackCode: "correct" }
    : { isCorrect: false, points: 0, maxPoints, feedbackCode: "incorrect" };
}
