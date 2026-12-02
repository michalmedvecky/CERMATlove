import { submitAttempt, type HelpUsed } from "@/lib/server/learning";
import { photoForStudent } from "@/lib/server/photo";
import { handle, json, requireStudent } from "@/lib/server/http";

export const dynamic = "force-dynamic";
const HELP: HelpUsed[] = ["hint", "explanation", "tutor"];
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const s = await requireStudent();
  const itemId = decodeURIComponent((await ctx.params).id);
  const b = (await req.json().catch(() => ({}))) as { answer?: unknown; timeSpentMs?: unknown; helpUsed?: unknown; photoId?: unknown };
  if (typeof b.answer !== "string" || b.answer.length > 200) return json({ error: "bad_request" }, 400);
  const helpUsed: HelpUsed = HELP.includes(b.helpUsed as HelpUsed) ? (b.helpUsed as HelpUsed) : "none";
  let source: Parameters<typeof submitAttempt>[5] = { kind: "typed" };
  if (typeof b.photoId === "string") {
    // Odpověď z fotky: LLM ji jen přečetlo, hodnotí deterministický grading (AGENTS.md pravidlo 3). Žák ji mohl opravit.
    const photo = await photoForStudent(s.id, b.photoId);
    if (!photo || photo.itemId !== itemId || photo.status !== "done") return json({ error: "bad_photo" }, 400);
    source = { kind: "photo", extracted: photo.result };
  }
  const r = await submitAttempt(s, itemId, b.answer, Number(b.timeSpentMs) || 0, helpUsed, source);
  if (!r) return json({ error: "not_found" }, 404);
  return json(r);
});
