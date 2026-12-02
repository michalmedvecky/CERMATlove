import "server-only";
import { and, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { grade } from "@cermatlove/grading";
import {
  dailyMix, displayedStreak, estimatePoints, localDate, masteryLevel, onGoalMet, outcomeScore, pace, updateRating, xpFor,
  START_RATING, type ItemHistory, type PoolItem,
} from "@cermatlove/core";
import { db } from "./db";

const MIN_FOR_ESTIMATE = 5;
type Student = typeof schema.students.$inferSelect;
export type HelpUsed = "none" | "hint" | "explanation" | "tutor";

/** Veřejný pohled na úlohu — BEZ klíče (AGENTS.md pravidla 1–3). */
export interface PublicItem {
  id: string; subject: "CJ" | "M"; examId: string; year: number; term: string; itemNumber: string; subitems: string[];
  skillId: string; nodeId: string; difficulty: number | null; answerType: "single_choice" | "short_numeric";
  prompt: string; options: { id: string; label: string }[] | null; answerUnit: string | null;
  /** transcript = ověřený textový přepis obrázku (media_transcripts, status auto_checked), jinak null → zobrazí se obrázek. */
  displayMedia: { role: "question" | "stimulus"; order: number; path: string; transcript: string | null }[]; maxPoints: number; hasHelp: boolean;
}

/** Ověřené přepisy obrázků podle SHA (jen status=auto_checked). */
export async function transcriptsFor(shas: string[]): Promise<Map<string, string>> {
  if (!shas.length) return new Map();
  const rows = await db().select({ sha256: schema.mediaTranscripts.sha256, markdown: schema.mediaTranscripts.markdown }).from(schema.mediaTranscripts)
    .where(and(inArray(schema.mediaTranscripts.sha256, shas), eq(schema.mediaTranscripts.status, "auto_checked")));
  return new Map(rows.map((r) => [r.sha256, r.markdown]));
}

export async function pool(): Promise<(PoolItem & { maxPoints: number })[]> {
  return db().select({ id: schema.items.id, skillId: schema.items.skillId, nodeId: schema.items.nodeId, difficulty: schema.items.difficulty, subject: schema.items.subject, maxPoints: schema.items.maxPoints })
    .from(schema.items).where(eq(schema.items.active, true));
}

export async function publicItem(id: string): Promise<PublicItem | null> {
  const [row] = await db().select({ item: schema.items, helpId: schema.itemHelp.itemId }).from(schema.items)
    .leftJoin(schema.itemHelp, eq(schema.itemHelp.itemId, schema.items.id))
    .where(and(eq(schema.items.id, id), eq(schema.items.active, true)));
  if (!row) return null;
  const i = row.item;
  const media = i.displayMedia as { role: "question" | "stimulus"; order: number; path: string; sha256: string }[];
  const tr = await transcriptsFor(media.map((m) => m.sha256));
  return {
    id: i.id, subject: i.subject, examId: i.examId, year: i.year, term: i.term, itemNumber: i.itemNumber, subitems: (i.subitems as string[] | null) ?? [],
    skillId: i.skillId, nodeId: i.nodeId, difficulty: i.difficulty, answerType: i.answerType, prompt: i.prompt,
    options: i.options as PublicItem["options"], answerUnit: i.answerUnit,
    displayMedia: media.map((m) => ({ role: m.role, order: m.order, path: m.path, transcript: tr.get(m.sha256) ?? null })),
    maxPoints: i.maxPoints, hasHelp: !!row.helpId,
  };
}

async function ratings(studentId: string) {
  const rows = await db().select().from(schema.mastery).where(eq(schema.mastery.studentId, studentId));
  return { rows, map: new Map(rows.map((r) => [r.skillId, r.rating])) };
}

async function history(studentId: string) {
  const rows = await db().select({ itemId: schema.attempts.itemId, isCorrect: schema.attempts.isCorrect, createdAt: schema.attempts.createdAt })
    .from(schema.attempts).where(eq(schema.attempts.studentId, studentId)).orderBy(schema.attempts.createdAt);
  const h = new Map<string, ItemHistory>();
  for (const r of rows) {
    const prev = h.get(r.itemId);
    h.set(r.itemId, { lastCorrect: r.isCorrect, lastAt: r.createdAt.toISOString().slice(0, 10), everCorrect: (prev?.everCorrect ?? false) || r.isCorrect });
  }
  return h;
}

export async function todaysMix(student: Student) {
  const today = localDate(new Date(), student.timezone);
  const [p, h, r] = await Promise.all([pool(), history(student.id), ratings(student.id)]);
  const mix = dailyMix(p, h, r.map, student.dailyGoal, today, student.id);
  const doneToday = await db().select({ itemId: schema.attempts.itemId }).from(schema.attempts)
    .where(and(eq(schema.attempts.studentId, student.id), sql`(${schema.attempts.createdAt} at time zone ${student.timezone})::date = ${today}::date`));
  const done = new Set(doneToday.map((d) => d.itemId));
  return mix.map((m) => ({ ...m, done: done.has(m.id), item: p.find((x) => x.id === m.id)! }));
}

/** Další úloha k procvičení v nadkategorii (nodeId) nebo dovednosti. */
export async function nextInTopic(student: Student, nodeId: string) {
  const [p, h] = await Promise.all([pool(), history(student.id)]);
  const open = p.filter((i) => (i.nodeId === nodeId || i.skillId === nodeId) && !h.get(i.id)?.everCorrect);
  open.sort((a, b) => Number(h.has(a.id)) - Number(h.has(b.id)) || (a.difficulty ?? 2) - (b.difficulty ?? 2));
  return open[0]?.id ?? null;
}

export async function submitAttempt(student: Student, itemId: string, answer: string, timeSpentMs: number, helpUsed: HelpUsed, source: { kind: "typed" } | { kind: "photo"; extracted: unknown } = { kind: "typed" }) {
  const [row] = await db().select({ item: schema.items, key: schema.itemGrading }).from(schema.items)
    .innerJoin(schema.itemGrading, eq(schema.itemGrading.itemId, schema.items.id))
    .where(and(eq(schema.items.id, itemId), eq(schema.items.active, true)));
  if (!row) return null;
  const k = row.key;
  const result = grade({ scoreRule: k.scoreRule, canonicalAnswer: k.canonicalAnswer, acceptedInputs: k.acceptedInputs as string[] | null, normalizationPolicy: k.normalizationPolicy, itemMaxPoints: k.itemMaxPoints }, answer);
  if (result.feedbackCode === "empty") return { result, xp: 0, goalJustMet: false, streak: null };

  const today = localDate(new Date(), student.timezone);
  const xp = xpFor(result.isCorrect, helpUsed);
  return db().transaction(async (tx) => {
    await tx.insert(schema.attempts).values({
      studentId: student.id, itemId, snapshotId: row.item.snapshotId, mode: "practice", answerRaw: answer.slice(0, 200), answerSource: source.kind, extracted: source.kind === "photo" ? source.extracted : null,
      isCorrect: result.isCorrect, points: result.points, maxPoints: result.maxPoints, timeSpentMs: Math.max(0, Math.min(timeSpentMs, 6 * 3600_000)), helpUsed,
    });
    // mastery dovednosti
    const [m] = await tx.select().from(schema.mastery).where(and(eq(schema.mastery.studentId, student.id), eq(schema.mastery.skillId, row.item.skillId)));
    const rating = updateRating(m?.rating ?? START_RATING, m?.nAttempts ?? 0, row.item.difficulty, outcomeScore(result.isCorrect, helpUsed));
    const n = (m?.nAttempts ?? 0) + 1;
    await tx.insert(schema.mastery).values({ studentId: student.id, skillId: row.item.skillId, rating, nAttempts: n, level: masteryLevel(rating, n) })
      .onConflictDoUpdate({ target: [schema.mastery.studentId, schema.mastery.skillId], set: { rating, nAttempts: n, level: masteryLevel(rating, n), updatedAt: new Date() } });
    // denní aktivita: počítají se různé úlohy za den
    const [already] = await tx.select({ c: sql<number>`count(*)::int` }).from(schema.attempts)
      .where(and(eq(schema.attempts.studentId, student.id), eq(schema.attempts.itemId, itemId), sql`(${schema.attempts.createdAt} at time zone ${student.timezone})::date = ${today}::date`));
    const newItem = (already?.c ?? 0) <= 1;
    const [day] = await tx.insert(schema.dailyActivity).values({ studentId: student.id, date: today, itemsDone: newItem ? 1 : 0, xp })
      .onConflictDoUpdate({ target: [schema.dailyActivity.studentId, schema.dailyActivity.date], set: { itemsDone: sql`${schema.dailyActivity.itemsDone} + ${newItem ? 1 : 0}`, xp: sql`${schema.dailyActivity.xp} + ${xp}` } })
      .returning();
    let goalJustMet = false;
    let [st] = await tx.select().from(schema.streaks).where(eq(schema.streaks.studentId, student.id));
    if (day && !day.goalMet && day.itemsDone >= student.dailyGoal) {
      goalJustMet = true;
      const { state, freezeUsed } = onGoalMet({ current: st?.current ?? 0, longest: st?.longest ?? 0, freezesAvailable: st?.freezesAvailable ?? 1, lastGoalDate: st?.lastGoalDate ?? null }, today);
      await tx.update(schema.dailyActivity).set({ goalMet: true, freezeUsed }).where(and(eq(schema.dailyActivity.studentId, student.id), eq(schema.dailyActivity.date, today)));
      [st] = await tx.insert(schema.streaks).values({ studentId: student.id, ...state }).onConflictDoUpdate({ target: schema.streaks.studentId, set: state }).returning();
    }
    return { result, xp, goalJustMet, streak: st?.current ?? 0 };
  });
}

/** Nápověda / vysvětlení (pedagogicalHelp) a po vysvětlení i oficiální klíč. Nikdy partScoring. */
export async function help(itemId: string, level: "hint" | "explanation") {
  const [h] = await db().select().from(schema.itemHelp).where(eq(schema.itemHelp.itemId, itemId));
  if (level === "hint") return { hint: h?.hint ?? null };
  const [k] = await db().select({ canonicalAnswer: schema.itemGrading.canonicalAnswer, answerUnit: schema.itemGrading.answerUnit }).from(schema.itemGrading).where(eq(schema.itemGrading.itemId, itemId));
  return { hint: h?.hint ?? null, explanation: h?.explanation ?? null, officialAnswer: k?.canonicalAnswer ?? null, unit: k?.answerUnit ?? null };
}

export async function progress(student: Student) {
  const today = localDate(new Date(), student.timezone);
  const [p, h, r, stRows, days] = await Promise.all([
    pool(), history(student.id), ratings(student.id),
    db().select().from(schema.streaks).where(eq(schema.streaks.studentId, student.id)),
    db().select().from(schema.dailyActivity).where(and(eq(schema.dailyActivity.studentId, student.id), gte(schema.dailyActivity.date, sql`(${today}::date - 6)`))).orderBy(desc(schema.dailyActivity.date)),
  ]);
  const st = stRows[0];
  const streak = displayedStreak({ current: st?.current ?? 0, longest: st?.longest ?? 0, freezesAvailable: st?.freezesAvailable ?? 0, lastGoalDate: st?.lastGoalDate ?? null }, today);
  const todayRow = days.find((d) => d.date === today);
  const totalXp = (await db().select({ xp: sql<number>`coalesce(sum(${schema.dailyActivity.xp}),0)::int` }).from(schema.dailyActivity).where(eq(schema.dailyActivity.studentId, student.id)))[0]?.xp ?? 0;

  // mapa: nadkategorie (nodeId) — úroveň = průměr úrovní dovedností, které žák zkusil
  const nodes = new Map<string, { nodeId: string; subject: "CJ" | "M"; total: number; solved: number; levels: number[] }>();
  for (const i of p) {
    const n = nodes.get(i.nodeId) ?? { nodeId: i.nodeId, subject: i.subject, total: 0, solved: 0, levels: [] };
    n.total++; if (h.get(i.id)?.everCorrect) n.solved++;
    nodes.set(i.nodeId, n);
  }
  for (const m of r.rows) { const nodeId = p.find((i) => i.skillId === m.skillId)?.nodeId; if (nodeId) nodes.get(nodeId)?.levels.push(m.level); }
  const map = [...nodes.values()].map((n) => ({ nodeId: n.nodeId, subject: n.subject, total: n.total, solved: n.solved, level: n.levels.length ? Math.round(n.levels.reduce((a, b) => a + b, 0) / n.levels.length) : 0 }));

  const openItems = p.filter((i) => !h.get(i.id)?.everCorrect).length;
  const itemsLast7Days = days.reduce((s, d) => s + d.itemsDone, 0);
  return {
    today,
    streak: { ...streak, longest: st?.longest ?? 0, freezes: st?.freezesAvailable ?? 0 },
    week: Array.from({ length: 7 }, (_, k) => {
      const d = new Date(Date.parse(today + "T00:00:00Z") - (6 - k) * 86_400_000).toISOString().slice(0, 10);
      const row = days.find((x) => x.date === d);
      return { date: d, goalMet: !!row?.goalMet, freeze: !!row?.freezeUsed };
    }),
    todayDone: todayRow?.itemsDone ?? 0,
    dailyGoal: student.dailyGoal,
    totalXp,
    map,
    // Odhad ukazujeme až po MIN_FOR_ESTIMATE pokusech v předmětu — dřív by to byla jen startovní hodnota.
    estimate: (["CJ", "M"] as const).reduce((acc, subj) => {
      const tried = r.rows.filter((m) => p.find((i) => i.skillId === m.skillId)?.subject === subj).reduce((s, m) => s + m.nAttempts, 0);
      acc[subj] = { points: estimatePoints(p, r.map, subj), tried, ready: tried >= MIN_FOR_ESTIMATE };
      return acc;
    }, {} as Record<"CJ" | "M", { points: number; tried: number; ready: boolean }>),
    pace: pace({ today, examDate: student.examDate, openItems, itemsLast7Days }),
    targetPoints: student.targetPoints,
    solved: p.length - openItems,
    poolSize: p.length,
  };
}
