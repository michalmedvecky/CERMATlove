import { describe, expect, it } from "vitest";
import {
  CRISIS_TEXT, FakeProvider, QUICK, isCrisis, leaksAnswer, providerFromEnv, revealAllowed, tutorSystem, tutorTurn, visionUserText,
  type TutorContext,
} from "../src/index";

const img = { mime: "image/png" as const, data: new Uint8Array([1, 2, 3]), label: "q" };
const ctxNum: TutorContext = {
  prompt: "Vypočtěte obvod.", itemImages: [img], subject: "M", answerType: "short_numeric", options: null,
  officialAnswer: "42", answerUnit: "cm", help: { hint: "Sečti strany.", explanation: "a+b+c" }, attempts: [{ answer: "40", isCorrect: false }],
  photoSteps: ["10+12+20=40"], cringeLevel: 1,
};
const ctxChoice: TutorContext = { ...ctxNum, subject: "CJ", answerType: "single_choice", options: [{ id: "A", label: "x" }, { id: "B", label: "y" }], officialAnswer: "B", answerUnit: null };

describe("vision prompt", () => {
  it("nikdy neobsahuje správnou odpověď, jen formát", () => {
    const t = visionUserText({ photo: img, itemImages: [img], prompt: "Kolik?", answerFormat: { type: "short_numeric", unit: "cm" } });
    expect(t).toContain("číslo");
    expect(t).toContain("cm");
    const c = visionUserText({ photo: img, itemImages: [], prompt: "?", answerFormat: { type: "single_choice", optionIds: ["A", "B", "C", "D"] } });
    expect(c).toContain("A, B, C, D");
  });
});

describe("tutor system prompt", () => {
  it("obsahuje oficiální klíč, pomoc, pokus a kroky z fotky, ale nic o partScoring", () => {
    const s = tutorSystem(ctxNum, []);
    expect(s).toContain("42 cm");
    expect(s).toContain("Sečti strany.");
    expect(s).toContain("„40“ (špatně)");
    expect(s).toContain("10+12+20=40");
    expect(s).toContain("ZATÍM NEŘÍKEJ");
    expect(s.toLowerCase()).not.toContain("partscoring");
  });
  it("po dvou krocích žáka výsledek povolí", () => {
    const h = [{ role: "user" as const, content: QUICK.start }, { role: "assistant" as const, content: "?" }, { role: "user" as const, content: "sečtu strany" }, { role: "assistant" as const, content: "?" }, { role: "user" as const, content: "vyjde 40" }];
    expect(revealAllowed(h)).toBe(true);
    expect(tutorSystem(ctxNum, h)).toContain("teď smíš říct");
  });
  it("rychlá tlačítka se nepočítají jako kroky, druhá výslovná prosba ano", () => {
    expect(revealAllowed([{ role: "user", content: QUICK.start }, { role: "user", content: QUICK.confused }])).toBe(false);
    expect(revealAllowed([{ role: "user", content: "řekni mi výsledek" }])).toBe(false);
    expect(revealAllowed([{ role: "user", content: "řekni mi výsledek" }, { role: "user", content: "fakt, dej mi tu odpověď" }])).toBe(true);
  });
});

describe("leaksAnswer", () => {
  it("číselný výsledek jako samostatné číslo", () => {
    expect(leaksAnswer("Výsledek je 42 cm.", ctxNum)).toBe(true);
    expect(leaksAnswer("42", ctxNum)).toBe(true);
    expect(leaksAnswer("Kolik je 420 děleno 10?", ctxNum)).toBe(false);
    expect(leaksAnswer("Máš 4,2? Zkus to znovu.", ctxNum)).toBe(false);
    expect(leaksAnswer("Je to 2,5.", { answerType: "short_numeric", officialAnswer: "2.5" })).toBe(true);
  });
  it("písmeno u výběru jen v kontextu odpovědi", () => {
    expect(leaksAnswer("Správně je B.", ctxChoice)).toBe(true);
    expect(leaksAnswer("Odpověď: B", ctxChoice)).toBe(true);
    expect(leaksAnswer("Podívej se na možnost B a porovnej ji s A.", ctxChoice)).toBe(false);
  });
});

describe("krize", () => {
  it("pozná krizová slova i bez diakritiky", () => {
    expect(isCrisis("uz nechci zit")).toBe(true);
    expect(isCrisis("Chci umřít, tohle nedám")).toBe(true);
    expect(isCrisis("tahle úloha mě zabije")).toBe(false);
  });
});

describe("tutorTurn", () => {
  it("při krizi nevolá LLM a vrátí text s Linkou bezpečí", async () => {
    const p = new FakeProvider();
    const r = await tutorTurn(p, ctxNum, [{ role: "user", content: "nechci už žít" }]);
    expect(r.crisis).toBe(true);
    expect(r.text).toBe(CRISIS_TEXT);
    expect(r.text).toContain("116 111");
    expect(p.calls).toHaveLength(0);
  });
  it("předčasné prozrazení → retry, pak záložní otázka", async () => {
    const p = new FakeProvider({ tutorText: () => "Je to 42." });
    const r = await tutorTurn(p, ctxNum, [{ role: "user", content: QUICK.start }]);
    expect(r.guarded).toBe(true);
    expect(r.text).not.toContain("42");
    expect(p.calls).toHaveLength(2);
  });
  it("retry bez prozrazení se použije", async () => {
    let n = 0;
    const p = new FakeProvider({ tutorText: () => (n++ === 0 ? "Výsledek je 42 cm." : "Které strany máš sečíst?") });
    const r = await tutorTurn(p, ctxNum, [{ role: "user", content: QUICK.start }]);
    expect(r.text).toBe("Které strany máš sečíst?");
  });
  it("po povolení výsledek projde", async () => {
    const p = new FakeProvider({ tutorText: () => "Ano, je to 42 cm, protože 10+12+20 = 42." });
    const h = [{ role: "user" as const, content: "řekni výsledek" }, { role: "assistant" as const, content: "?" }, { role: "user" as const, content: "prosím řekni mi výsledek" }];
    const r = await tutorTurn(p, ctxNum, h);
    expect(r.guarded).toBe(false);
    expect(r.text).toContain("42");
  });
});

describe("providerFromEnv", () => {
  it("bez klíče null, s klíčem openai, fake na požádání", () => {
    expect(providerFromEnv({})).toBeNull();
    expect(providerFromEnv({ OPENAI_API_KEY: "sk-test" })?.name).toBe("openai");
    expect(providerFromEnv({ LLM_API_KEY: "sk-test", LLM_PROVIDER: "openai" })?.name).toBe("openai");
    expect(providerFromEnv({ LLM_PROVIDER: "fake" })?.name).toBe("fake");
    expect(providerFromEnv({ LLM_PROVIDER: "openai" })).toBeNull();
  });
  it("fake vision čte odpověď vloženou do bajtů fotky", async () => {
    const p = new FakeProvider();
    const r = await p.extractAnswer({ photo: { ...img, data: new TextEncoder().encode("xx ANSWER:17,5 yy") }, itemImages: [], prompt: "", answerFormat: { type: "short_numeric", unit: null } });
    expect(r).toMatchObject({ finalAnswer: "17,5", unreadable: false });
  });
});
