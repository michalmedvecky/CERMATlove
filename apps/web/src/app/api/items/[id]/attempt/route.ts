import { submitAttempt, type HelpUsed } from "@/lib/server/learning";
import { handle, json, requireStudent } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const s = await requireStudent();
  const { id } = await ctx.params;
  const b = (await req.json().catch(() => ({}))) as { answer?: unknown; timeSpentMs?: unknown; helpUsed?: unknown };
  if (typeof b.answer !== "string" || b.answer.length > 200) return json({ error: "bad_request" }, 400);
  const helpUsed: HelpUsed = b.helpUsed === "hint" || b.helpUsed === "explanation" ? b.helpUsed : "none";
  const r = await submitAttempt(s, decodeURIComponent(id), b.answer, Number(b.timeSpentMs) || 0, helpUsed);
  if (!r) return json({ error: "not_found" }, 404);
  return json(r);
});
