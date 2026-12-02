import type { LlmProvider, TutorContext, TutorReply, TutorTurn } from "./types";
import { CRISIS_TEXT, FALLBACK_TEXT, isCrisis, leaksAnswer, revealAllowed } from "./prompts";

export interface TutorOutcome extends TutorReply { crisis: boolean; guarded: boolean }

/**
 * Jeden tah tutora s pojistkami nad promptem:
 * - krizová slova → předpřipravený text s Linkou bezpečí, LLM se nevolá;
 * - prozrazení výsledku před povolením → 1 retry s upozorněním, pak bezpečná záložní otázka;
 * - prázdná odpověď → záložní otázka.
 */
export async function tutorTurn(provider: LlmProvider, ctx: TutorContext, history: TutorTurn[]): Promise<TutorOutcome> {
  const last = history.at(-1);
  if (last?.role === "user" && isCrisis(last.content)) return { text: CRISIS_TEXT, flag: null, usage: null, crisis: true, guarded: false };

  const canReveal = revealAllowed(history);
  let reply = await provider.tutorReply(ctx, history);
  let guarded = false;
  if (!canReveal && leaksAnswer(reply.text, ctx)) {
    guarded = true;
    const retry = await provider.tutorReply(ctx, [
      ...history,
      { role: "assistant", content: reply.text },
      { role: "user", content: "(Systém: Tvoje poslední zpráva prozradila výsledek, to je proti pravidlu 2. Napiš ji znovu bez výsledku, jen jeden krok a jednu otázku.)" },
    ]);
    const flag = reply.flag ?? retry.flag;
    const usage = sumUsage(reply.usage, retry.usage);
    reply = !retry.text || leaksAnswer(retry.text, ctx) ? { text: FALLBACK_TEXT, flag, usage } : { ...retry, flag, usage };
  }
  if (!reply.text.trim()) reply = { ...reply, text: FALLBACK_TEXT };
  return { ...reply, crisis: false, guarded };
}

function sumUsage(a: TutorReply["usage"], b: TutorReply["usage"]): TutorReply["usage"] {
  if (!a && !b) return null;
  return { inputTokens: (a?.inputTokens ?? 0) + (b?.inputTokens ?? 0), outputTokens: (a?.outputTokens ?? 0) + (b?.outputTokens ?? 0) };
}
