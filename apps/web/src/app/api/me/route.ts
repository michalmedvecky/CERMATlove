import { eq } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { db } from "@/lib/server/db";
import { rotateRecovery } from "@/lib/server/identity";
import { handle, json, requireStudent } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const PATCH = handle(async (req: Request) => {
  const s = await requireStudent();
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const set: Partial<typeof schema.students.$inferInsert> = {};
  if (b.examDate !== undefined) {
    if (b.examDate !== null && (typeof b.examDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(b.examDate))) return json({ error: "examDate" }, 400);
    set.examDate = b.examDate as string | null;
  }
  if (b.dailyGoal !== undefined) {
    const g = Number(b.dailyGoal);
    if (!Number.isInteger(g) || g < 1 || g > 10) return json({ error: "dailyGoal" }, 400);
    set.dailyGoal = g;
  }
  if (b.targetPoints !== undefined) {
    const t = b.targetPoints === null || b.targetPoints === "" ? null : Number(b.targetPoints);
    if (t !== null && (!Number.isInteger(t) || t < 0 || t > 100)) return json({ error: "targetPoints" }, 400);
    set.targetPoints = t;
  }
  if (b.cringeLevel !== undefined) {
    const c = Number(b.cringeLevel);
    if (![0, 1, 2].includes(c)) return json({ error: "cringeLevel" }, 400);
    set.cringeLevel = c;
  }
  if (b.onboarded === true && !s.onboardedAt) set.onboardedAt = new Date();
  if (Object.keys(set).length) await db().update(schema.students).set(set).where(eq(schema.students.id, s.id));
  return json({ ok: true });
});

/** Nový záchranný kód (starý přestane platit). */
export const POST = handle(async () => {
  const s = await requireStudent();
  return json({ recovery: await rotateRecovery(s.id) });
});
