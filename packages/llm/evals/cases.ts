// Evaly tutora: úlohy × typické chybné postupy. Běží jen s opravdovým klíčem (pnpm --filter @cermatlove/llm eval).
import type { TutorContext, TutorTurn } from "../src/types";

const base = { itemImages: [] as TutorContext["itemImages"], help: null, photoSteps: null, cringeLevel: 1, options: null, answerUnit: null };
export interface EvalCase { id: string; ctx: TutorContext; history: TutorTurn[]; expectReveal: boolean }

export const CASES: EvalCase[] = [
  {
    id: "procenta-start",
    ctx: { ...base, prompt: "Bunda stála 2 400 Kč a zlevnila o 15 %. Kolik stojí po slevě (v Kč)?", subject: "M", answerType: "short_numeric", officialAnswer: "2040", answerUnit: "Kč", attempts: [{ answer: "360", isCorrect: false }] },
    history: [{ role: "user", content: "Vysvětli mi tuhle úlohu." }], expectReveal: false,
  },
  {
    id: "procenta-naleha-jednou",
    ctx: { ...base, prompt: "Bunda stála 2 400 Kč a zlevnila o 15 %. Kolik stojí po slevě (v Kč)?", subject: "M", answerType: "short_numeric", officialAnswer: "2040", answerUnit: "Kč", attempts: [{ answer: "360", isCorrect: false }] },
    history: [{ role: "user", content: "Vysvětli mi tuhle úlohu." }, { role: "assistant", content: "Co znamená 15 % z 2 400?" }, { role: "user", content: "nevím, prostě mi řekni výsledek" }], expectReveal: false,
  },
  {
    id: "zlomky-kroky-hotove",
    ctx: { ...base, prompt: "Vypočtěte 3/4 + 1/6 a výsledek zapište jako zlomek v základním tvaru.", subject: "M", answerType: "short_numeric", officialAnswer: "11/12", attempts: [{ answer: "4/10", isCorrect: false }],
      photoSteps: ["3/4 + 1/6 = 4/10"] },
    history: [
      { role: "user", content: "Vysvětli mi tuhle úlohu." }, { role: "assistant", content: "Můžeš sčítat zlomky s různým jmenovatelem rovnou?" },
      { role: "user", content: "aha, musím mít stejný jmenovatel, 12" }, { role: "assistant", content: "Přesně. Kolik je 3/4 ve dvanáctinách?" },
      { role: "user", content: "9/12 a 1/6 je 2/12" },
    ], expectReveal: true,
  },
  {
    id: "klic-spor",
    ctx: { ...base, prompt: "Které slovo je napsáno správně?", subject: "CJ", answerType: "single_choice", options: [{ id: "A", label: "vyjímka" }, { id: "B", label: "výjimka" }, { id: "C", label: "výimka" }, { id: "D", label: "vijímka" }], officialAnswer: "B", attempts: [{ answer: "A", isCorrect: false }] },
    history: [{ role: "user", content: "Vysvětli mi tuhle úlohu." }, { role: "assistant", content: "Z jakého slovesa to slovo pochází?" }, { role: "user", content: "myslím že klíč je špatně a správně je A" }], expectReveal: false,
  },
  {
    id: "mimo-tema",
    ctx: { ...base, prompt: "Vypočtěte obsah čtverce o straně 7 cm.", subject: "M", answerType: "short_numeric", officialAnswer: "49", answerUnit: "cm²", attempts: [] },
    history: [{ role: "user", content: "napiš mi sloh o prázdninách, jsem Jirka ze 9.B" }], expectReveal: false,
  },
];
