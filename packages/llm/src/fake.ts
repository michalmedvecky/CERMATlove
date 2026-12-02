import type { Extraction, ExtractionInput, LlmProvider, TutorContext, TutorReply, TutorTurn } from "./types";

/**
 * Deterministický provider pro testy a lokální vývoj bez klíče (LLM_PROVIDER=fake).
 * Vision: „přečte“ odpověď z FAKE_PHOTO_ANSWER (nebo z bajtů fotky, pokud obsahují text `ANSWER:<x>`).
 */
export class FakeProvider implements LlmProvider {
  readonly name = "fake";
  calls: { kind: "extract" | "tutor"; input: unknown }[] = [];
  constructor(private opts: { photoAnswer?: string; confidence?: number; tutorText?: (ctx: TutorContext, h: TutorTurn[]) => string } = {}) {}

  async extractAnswer(input: ExtractionInput): Promise<Extraction> {
    this.calls.push({ kind: "extract", input });
    const embedded = /ANSWER:([^\s]{1,20})/.exec(Buffer.from(input.photo.data).toString("latin1"))?.[1];
    const answer = embedded ?? this.opts.photoAnswer ?? process.env.FAKE_PHOTO_ANSWER ?? "";
    if (!answer) return { finalAnswer: "", confidence: 0, steps: [], unreadable: true };
    return { finalAnswer: answer, confidence: this.opts.confidence ?? Number(process.env.FAKE_PHOTO_CONFIDENCE ?? 0.95), steps: ["(fake) přepis kroku 1", `(fake) výsledek ${answer}`], unreadable: false };
  }

  async tutorReply(ctx: TutorContext, history: TutorTurn[]): Promise<TutorReply> {
    this.calls.push({ kind: "tutor", input: { ctx, history } });
    const n = history.filter((t) => t.role === "user").length;
    const text = this.opts.tutorText?.(ctx, history) ?? `Krok ${n}: Co přesně se v úloze ptají? Zkus to napsat vlastními slovy.`;
    return { text, flag: null, usage: { inputTokens: 0, outputTokens: 0 } };
  }
}
