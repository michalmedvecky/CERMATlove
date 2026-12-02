import { currentParent, unlinkChild } from "@/lib/server/parent";
import { handle, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const POST = handle(async (req: Request) => {
  const p = await currentParent();
  if (!p) return json({ error: "no_parent" }, 401);
  const b = (await req.json().catch(() => ({}))) as { studentId?: unknown };
  if (typeof b.studentId !== "string" || !/^[0-9a-f-]{36}$/.test(b.studentId)) return json({ error: "bad_request" }, 400);
  await unlinkChild(p.id, b.studentId);
  return json({ ok: true });
});
