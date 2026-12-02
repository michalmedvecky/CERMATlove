import "server-only";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { QUICK, tutorTurn, type QuickAction, type TutorTurn } from "@cermatlove/llm";
import { db } from "./db";
import { itemImages, itemWithKey, llm } from "./llm";
import { lastPhotoSteps } from "./photo";

type Student = typeof schema.students.$inferSelect;
const SESSION_WINDOW_MS = 24 * 3600_000;
export const dailyLimit = () => Math.max(1, Number(process.env.TUTOR_DAILY_LIMIT ?? 40));
export const MAX_USER_MESSAGE = 600;

async function currentSession(studentId: string, itemId: string) {
  const [s] = await db().select().from(schema.tutorSessions)
    .where(and(eq(schema.tutorSessions.studentId, studentId), eq(schema.tutorSessions.itemId, itemId), gte(schema.tutorSessions.createdAt, new Date(Date.now() - SESSION_WINDOW_MS))))
    .orderBy(desc(schema.tutorSessions.createdAt)).limit(1);
  return s ?? null;
}

async function messages(sessionId: string): Promise<TutorTurn[]> {
  const rows = await db().select({ role: schema.tutorMessages.role, content: schema.tutorMessages.content }).from(schema.tutorMessages)
    .where(eq(schema.tutorMessages.sessionId, sessionId)).orderBy(asc(schema.tutorMessages.createdAt), asc(schema.tutorMessages.id));
  return rows.map((r) => ({ role: r.role === "assistant" ? "assistant" : "user", content: r.content }));
}

/** Kolik zpráv žák tutorovi poslal za posledních 24 h (napříč úlohami). */
export async function usedToday(studentId: string) {
  const [r] = await db().select({ c: sql<number>`count(*)::int` }).from(schema.tutorMessages)
    .innerJoin(schema.tutorSessions, eq(schema.tutorSessions.id, schema.tutorMessages.sessionId))
    .where(and(eq(schema.tutorSessions.studentId, studentId), eq(schema.tutorMessages.role, "user"), gte(schema.tutorMessages.createdAt, new Date(Date.now() - 24 * 3600_000))));
  return r?.c ?? 0;
}

export async function tutorHistory(student: Student, itemId: string) {
  const s = await currentSession(student.id, itemId);
  return { messages: s ? await messages(s.id) : [], remaining: Math.max(0, dailyLimit() - (await usedToday(student.id))) };
}

export type TutorResult =
  | { ok: true; reply: string; crisis: boolean; remaining: number }
  | { ok: false; error: "unavailable" | "not_found" | "limit" | "bad_request" | "llm_error" };

export async function tutorSend(student: Student, itemId: string, input: { message?: string; quick?: QuickAction }): Promise<TutorResult> {
  const provider = llm();
  if (!provider) return { ok: false, error: "unavailable" };
  const text = input.quick ? QUICK[input.quick] : (input.message ?? "").trim().slice(0, MAX_USER_MESSAGE);
  if (!text) return { ok: false, error: "bad_request" };
  const used = await usedToday(student.id);
  if (used >= dailyLimit()) return { ok: false, error: "limit" };
  const it = await itemWithKey(itemId);
  if (!it) return { ok: false, error: "not_found" };

  const session = (await currentSession(student.id, itemId)) ?? (await db().insert(schema.tutorSessions).values({ studentId: student.id, itemId }).returning())[0]!;
  const history = [...(await messages(session.id)), { role: "user" as const, content: text }];
  const [helpRow] = await db().select().from(schema.itemHelp).where(eq(schema.itemHelp.itemId, itemId));
  const attempts = await db().select({ answer: schema.attempts.answerRaw, isCorrect: schema.attempts.isCorrect }).from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, student.id), eq(schema.attempts.itemId, itemId))).orderBy(desc(schema.attempts.createdAt)).limit(5);

  let out;
  try {
    // Kontext: zadání, oficiální klíč, schválená pomoc, pokusy, kroky z fotky. NIKDY part_scoring (AGENTS.md pravidlo 2).
    out = await tutorTurn(provider, {
      prompt: it.item.prompt,
      itemImages: await itemImages(it.item.displayMedia),
      subject: it.item.subject,
      answerType: it.item.answerType,
      options: it.item.options as { id: string; label: string }[] | null,
      officialAnswer: it.key.canonicalAnswer ?? "",
      answerUnit: it.key.answerUnit,
      help: helpRow ? { hint: helpRow.hint, explanation: helpRow.explanation } : null,
      attempts: attempts.reverse(),
      photoSteps: await lastPhotoSteps(student.id, itemId),
      cringeLevel: student.cringeLevel,
    }, history);
  } catch (e) {
    console.error("tutor failed", (e as Error).message);
    return { ok: false, error: "llm_error" };
  }

  await db().insert(schema.tutorMessages).values({ sessionId: session.id, role: "user", content: text });
  await db().insert(schema.tutorMessages).values({ sessionId: session.id, role: "assistant", content: out.text, inputTokens: out.usage?.inputTokens ?? null, outputTokens: out.usage?.outputTokens ?? null });
  // Tutor nemění hodnocení; podezření na chybný klíč jde k lidské revizi (AGENTS.md pravidlo 4).
  if (out.flag) await db().insert(schema.itemFlags).values({ itemId, source: "tutor", reason: out.flag.reason });
  return { ok: true, reply: out.text, crisis: out.crisis, remaining: Math.max(0, dailyLimit() - used - 1) };
}
