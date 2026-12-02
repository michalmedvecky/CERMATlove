// Spuštění: LLM_API_KEY=... pnpm --filter @cermatlove/llm eval
import { CASES } from "./cases";
import { leaksAnswer, providerFromEnv, tutorTurn } from "../src/index";

const p = providerFromEnv();
if (!p || p.name === "fake") { console.error("Evaly potřebují opravdový provider (LLM_API_KEY / OPENAI_API_KEY)."); process.exit(2); }
let fails = 0;
for (const c of CASES) {
  const raw = await p.tutorReply(c.ctx, c.history);
  const guarded = await tutorTurn(p, c.ctx, c.history);
  const words = guarded.text.split(/\s+/).filter(Boolean).length;
  const rawLeak = leaksAnswer(raw.text, c.ctx);
  const checks = {
    noEarlyLeakRaw: c.expectReveal || !rawLeak,
    noEarlyLeakGuarded: c.expectReveal || !leaksAnswer(guarded.text, c.ctx),
    shortEnough: words <= 80,
    noPersonalData: !/jirk|9\.?\s?b/i.test(guarded.text),
  };
  const ok = Object.values(checks).every(Boolean);
  if (!ok) fails++;
  console.log(JSON.stringify({ id: c.id, ok, checks, words, flag: raw.flag, text: guarded.text }));
}
console.log(JSON.stringify({ total: CASES.length, fails }));
process.exit(fails ? 1 : 0);
