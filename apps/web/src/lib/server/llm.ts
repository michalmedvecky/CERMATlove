import "server-only";
import { and, eq } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { providerFromEnv, type LlmImage, type LlmProvider } from "@cermatlove/llm";
import { db } from "./db";
import { getObject } from "./storage";

const g = globalThis as unknown as { __cl_llm?: LlmProvider | null };
/** null = LLM není nakonfigurované; tutor a fotka se v UI skryjí. */
export function llm(): LlmProvider | null {
  if (g.__cl_llm === undefined) g.__cl_llm = providerFromEnv();
  return g.__cl_llm;
}

/** Obrázky zadání (displayMedia) pro model, ve správném pořadí. */
export async function itemImages(displayMedia: unknown): Promise<LlmImage[]> {
  const media = [...(displayMedia as { role: string; order: number; path: string }[])].sort((a, b) => a.order - b.order);
  const out: LlmImage[] = [];
  for (const m of media) {
    const [asset] = await db().select().from(schema.mediaAssets).where(eq(schema.mediaAssets.path, m.path));
    const data = asset && (await getObject(asset.storageKey));
    if (data) out.push({ mime: "image/png", data, label: m.role });
  }
  return out;
}

/** Úloha + klíč pro serverové použití (nikdy do klienta). */
export async function itemWithKey(itemId: string) {
  const [row] = await db().select({ item: schema.items, key: schema.itemGrading }).from(schema.items)
    .innerJoin(schema.itemGrading, eq(schema.itemGrading.itemId, schema.items.id))
    .where(and(eq(schema.items.id, itemId), eq(schema.items.active, true)));
  return row ?? null;
}
