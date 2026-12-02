import { z } from "zod";

/** Obrázek pro model: PNG/JPEG jako bajty. Nikdy nic, co identifikuje žáka (AGENTS.md pravidlo 5). */
export interface LlmImage { mime: "image/png" | "image/jpeg"; data: Uint8Array; label: string }

// ---- Vision extrakce -------------------------------------------------------

export const ExtractionSchema = z.object({
  /** Konečná odpověď tak, jak ji žák napsal (číslo / písmeno). Prázdný řetězec, když není čitelná. */
  finalAnswer: z.string().max(60),
  /** 0–1, jak moc si je model jistý přečtením (ne správností!). */
  confidence: z.number().min(0).max(1),
  /** Přepis kroků výpočtu (krátce, max ~12 řádků). Slouží tutorovi. */
  steps: z.array(z.string().max(200)).max(20),
  unreadable: z.boolean(),
});
export type Extraction = z.infer<typeof ExtractionSchema>;
export const UNREADABLE: Extraction = { finalAnswer: "", confidence: 0, steps: [], unreadable: true };

export interface ExtractionInput {
  /** Fotka řešení z papíru (už bez EXIF, zmenšená). */
  photo: LlmImage;
  /** Obrázky zadání (displayMedia), ve správném pořadí. */
  itemImages: LlmImage[];
  /** Textové zadání z korpusu (krátké). */
  prompt: string;
  /** Očekávaný formát odpovědi — NIKDY správná odpověď (ARCHITECTURE.md, „Upload fotky“). */
  answerFormat: { type: "single_choice"; optionIds: string[] } | { type: "short_numeric"; unit: string | null };
}

// ---- Tutor -----------------------------------------------------------------

export interface TutorTurn { role: "user" | "assistant"; content: string }

export interface TutorContext {
  prompt: string;
  itemImages: LlmImage[];
  subject: "CJ" | "M";
  answerType: "single_choice" | "short_numeric";
  options: { id: string; label: string }[] | null;
  /** Oficiální klíč CERMAT — tutor mu nesmí odporovat. */
  officialAnswer: string;
  answerUnit: string | null;
  /** Schválená pedagogická pomoc z korpusu (není oficiální řešení). */
  help: { hint: string | null; explanation: string | null } | null;
  /** Poslední pokusy žáka na této úloze (nejnovější poslední). */
  attempts: { answer: string; isCorrect: boolean }[];
  /** Kroky přečtené z fotky papíru, pokud žák fotil. */
  photoSteps: string[] | null;
  /** Odstupňování slangu z nastavení (0 = žádný, 2 = hodně). */
  cringeLevel: number;
}

export interface TutorReply {
  text: string;
  /** Tutor si myslí, že oficiální klíč je špatně → záznam do item_flags (AGENTS.md pravidlo 4). */
  flag: { reason: string } | null;
  usage: { inputTokens: number; outputTokens: number } | null;
}

export interface LlmProvider {
  readonly name: string;
  extractAnswer(input: ExtractionInput): Promise<Extraction>;
  tutorReply(ctx: TutorContext, history: TutorTurn[]): Promise<TutorReply>;
}
