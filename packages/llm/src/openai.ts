import OpenAI from "openai";
import type { ChatCompletionContentPart, ChatCompletionMessageParam, ChatCompletionTool } from "openai/resources/chat/completions";
import { ExtractionSchema, UNREADABLE, type Extraction, type ExtractionInput, type LlmImage, type LlmProvider, type TutorContext, type TutorReply, type TutorTurn } from "./types";
import { VISION_SYSTEM, visionUserText, tutorSystem } from "./prompts";

const EXTRACTION_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["finalAnswer", "confidence", "steps", "unreadable"],
  properties: {
    finalAnswer: { type: "string" },
    confidence: { type: "number" },
    steps: { type: "array", items: { type: "string" } },
    unreadable: { type: "boolean" },
  },
} as const;

const FLAG_TOOL: ChatCompletionTool = {
  type: "function",
  function: {
    name: "flag_item",
    description: "Nahlásí podezření, že oficiální klíč nebo zadání úlohy je chybné. Nemění hodnocení, jen vytvoří záznam pro lidskou revizi.",
    parameters: {
      type: "object", additionalProperties: false, required: ["reason"],
      properties: { reason: { type: "string", description: "Krátký věcný důvod (max 300 znaků)." } },
    },
    strict: true,
  },
};

const dataUrl = (img: LlmImage) => `data:${img.mime};base64,${Buffer.from(img.data).toString("base64")}`;
const imagePart = (img: LlmImage): ChatCompletionContentPart => ({ type: "image_url", image_url: { url: dataUrl(img), detail: "high" } });

export interface OpenAIProviderOptions { apiKey: string; visionModel: string; tutorModel: string; baseURL?: string; timeoutMs?: number }

export class OpenAIProvider implements LlmProvider {
  readonly name = "openai";
  private client: OpenAI;
  constructor(private opts: OpenAIProviderOptions) {
    this.client = new OpenAI({ apiKey: opts.apiKey, baseURL: opts.baseURL, timeout: opts.timeoutMs ?? 60_000, maxRetries: 2 });
  }

  async extractAnswer(input: ExtractionInput): Promise<Extraction> {
    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: VISION_SYSTEM },
      { role: "user", content: [{ type: "text", text: visionUserText(input) }, ...input.itemImages.map(imagePart), imagePart(input.photo)] },
    ];
    // Neplatný výstup = 1 retry, pak „nepřečteno“ (.claude/agents/tutor-llm.md).
    for (let attempt = 0; attempt < 2; attempt++) {
      const r = await this.client.chat.completions.create({
        model: this.opts.visionModel,
        messages,
        response_format: { type: "json_schema", json_schema: { name: "extraction", strict: true, schema: EXTRACTION_JSON_SCHEMA } },
        max_completion_tokens: 2000,
      });
      const parsed = safeJson(r.choices[0]?.message?.content);
      const ok = ExtractionSchema.safeParse(parsed);
      if (ok.success) return ok.data.unreadable ? { ...ok.data, finalAnswer: "" } : ok.data;
    }
    return UNREADABLE;
  }

  async tutorReply(ctx: TutorContext, history: TutorTurn[]): Promise<TutorReply> {
    const messages: ChatCompletionMessageParam[] = [
      { role: "system", content: tutorSystem(ctx, history) },
      { role: "user", content: [{ type: "text", text: "Obrázky zadání úlohy:" }, ...ctx.itemImages.map(imagePart)] },
      { role: "assistant", content: "Mám je. Můžeme začít." },
      ...history.map((t): ChatCompletionMessageParam => ({ role: t.role, content: t.content })),
    ];
    let flag: TutorReply["flag"] = null;
    let inputTokens = 0, outputTokens = 0;
    for (let round = 0; round < 3; round++) {
      const r = await this.client.chat.completions.create({ model: this.opts.tutorModel, messages, tools: [FLAG_TOOL], max_completion_tokens: 1500 });
      inputTokens += r.usage?.prompt_tokens ?? 0; outputTokens += r.usage?.completion_tokens ?? 0;
      const msg = r.choices[0]?.message;
      if (!msg) break;
      const calls = (msg.tool_calls ?? []).filter((c) => c.type === "function");
      if (!calls.length) return { text: (msg.content ?? "").trim(), flag, usage: { inputTokens, outputTokens } };
      messages.push({ role: "assistant", content: msg.content ?? null, tool_calls: calls });
      for (const c of calls) {
        const args = safeJson(c.function.arguments) as { reason?: unknown } | null;
        if (c.function.name === "flag_item" && typeof args?.reason === "string") flag = { reason: args.reason.slice(0, 300) };
        messages.push({ role: "tool", tool_call_id: c.id, content: "Zaznamenáno pro lidskou revizi. Pokračuj s žákem podle oficiálního klíče." });
      }
    }
    return { text: "", flag, usage: { inputTokens, outputTokens } };
  }
}

function safeJson(s: string | null | undefined): unknown {
  if (!s) return null;
  try { return JSON.parse(s); } catch { return null; }
}
