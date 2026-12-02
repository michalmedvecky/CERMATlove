// packages/llm — jediné místo, které volá externí LLM (AGENTS.md, Stack).
import { FakeProvider } from "./fake";
import { OpenAIProvider } from "./openai";
import type { LlmProvider } from "./types";

export * from "./types";
export { QUICK, type QuickAction, isCrisis, CRISIS_TEXT, leaksAnswer, revealAllowed, tutorSystem, visionUserText } from "./prompts";
export { tutorTurn, type TutorOutcome } from "./tutor";
export { FakeProvider } from "./fake";
export { OpenAIProvider } from "./openai";

export const DEFAULT_MODELS = { vision: "gpt-5.4-mini", tutor: "gpt-5.5" } as const;

/**
 * Provider z env. Vrací null, když LLM není nakonfigurované (appka pak funguje bez tutora a fotky).
 * LLM_PROVIDER=openai (výchozí, když je klíč) | fake. Klíč: LLM_API_KEY, nebo OPENAI_API_KEY.
 */
export function providerFromEnv(env: Record<string, string | undefined> = process.env): LlmProvider | null {
  const key = env.LLM_API_KEY || env.OPENAI_API_KEY;
  const name = (env.LLM_PROVIDER || (key ? "openai" : "")).toLowerCase();
  if (name === "fake") return new FakeProvider();
  if (name === "openai" && key) {
    return new OpenAIProvider({
      apiKey: key,
      baseURL: env.LLM_BASE_URL || undefined,
      visionModel: env.LLM_MODEL_VISION || DEFAULT_MODELS.vision,
      tutorModel: env.LLM_MODEL_TUTOR || DEFAULT_MODELS.tutor,
    });
  }
  return null;
}
