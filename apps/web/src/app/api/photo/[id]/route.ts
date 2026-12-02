import type { Extraction } from "@cermatlove/llm";
import { CONFIDENCE_OK, photoForStudent } from "@/lib/server/photo";
import { handle, json, requireStudent } from "@/lib/server/http";

export const dynamic = "force-dynamic";
/** Desktop se ptá na stav (polling). Vrací jen přečtenou odpověď, nic o správnosti. */
export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const s = await requireStudent();
  const p = await photoForStudent(s.id, (await ctx.params).id);
  if (!p) return json({ error: "not_found" }, 404);
  const r = p.result as Extraction | null;
  const expired = p.status === "waiting" && p.expiresAt.getTime() < Date.now();
  return json({
    status: expired ? "expired" : p.status,
    error: p.error,
    result: r ? { finalAnswer: r.finalAnswer, confidence: r.confidence, unreadable: r.unreadable, needsConfirm: r.unreadable || r.confidence < CONFIDENCE_OK } : null,
  });
});
