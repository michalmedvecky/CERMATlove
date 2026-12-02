import "server-only";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { and, asc, eq, gt, gte, isNull, sql } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { db } from "./db";
import { pepper, setCookie } from "./identity";
import { progress } from "./learning";

// Rodič: párovací kód od dítěte (6 znaků, 24 h) → cookie rodiče + vazba. Rodič vidí jen agregace (AGENTS.md pravidlo 5).
export const PARENT_COOKIE = "cl_par";
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // bez 0/O, 1/I
export const CODE_TTL_MS = 24 * 3600_000;
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
const hashCode = (c: string) => createHmac("sha256", pepper()).update(`pair:${normalizePairingCode(c)}`).digest("hex");
export const normalizePairingCode = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").replace(/O/g, "0").replace(/I/g, "1");

export async function createPairingCode(studentId: string) {
  const code = Array.from({ length: 6 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
  // předchozí nepoužité kódy zneplatníme
  await db().update(schema.pairingCodes).set({ expiresAt: new Date() }).where(and(eq(schema.pairingCodes.studentId, studentId), isNull(schema.pairingCodes.usedAt), gt(schema.pairingCodes.expiresAt, new Date())));
  const expiresAt = new Date(Date.now() + CODE_TTL_MS);
  await db().insert(schema.pairingCodes).values({ codeHash: hashCode(code), studentId, expiresAt });
  return { code, expiresAt };
}

export async function currentParent() {
  const token = (await cookies()).get(PARENT_COOKIE)?.value;
  if (!token) return null;
  const [p] = await db().select().from(schema.parents).where(eq(schema.parents.deviceTokenHash, hashToken(token)));
  return p ?? null;
}

/** Spáruje rodiče s dítětem. Rodič bez cookie dostane nové zařízení (žádný e-mail, žádné jméno). */
export async function pairParent(code: string) {
  const norm = normalizePairingCode(code);
  if (norm.length !== 6) return null;
  const [pc] = await db().select().from(schema.pairingCodes)
    .where(and(eq(schema.pairingCodes.codeHash, hashCode(norm)), isNull(schema.pairingCodes.usedAt), gt(schema.pairingCodes.expiresAt, new Date())));
  if (!pc) return null;
  let parent = await currentParent();
  if (!parent) {
    const token = randomBytes(32).toString("base64url");
    parent = (await db().insert(schema.parents).values({ deviceTokenHash: hashToken(token) }).returning())[0]!;
    await setCookie(token, PARENT_COOKIE);
  }
  await db().update(schema.pairingCodes).set({ usedAt: new Date() }).where(eq(schema.pairingCodes.codeHash, pc.codeHash));
  await db().insert(schema.parentLinks).values({ parentId: parent.id, studentId: pc.studentId })
    .onConflictDoUpdate({ target: [schema.parentLinks.parentId, schema.parentLinks.studentId], set: { revokedAt: null } });
  return parent;
}

export async function unlinkChild(parentId: string, studentId: string) {
  await db().update(schema.parentLinks).set({ revokedAt: new Date() }).where(and(eq(schema.parentLinks.parentId, parentId), eq(schema.parentLinks.studentId, studentId)));
}

export async function linkedParents(studentId: string) {
  const [r] = await db().select({ c: sql<number>`count(*)::int` }).from(schema.parentLinks).where(and(eq(schema.parentLinks.studentId, studentId), isNull(schema.parentLinks.revokedAt)));
  return r?.c ?? 0;
}
export async function revokeAllParents(studentId: string) {
  await db().update(schema.parentLinks).set({ revokedAt: new Date() }).where(and(eq(schema.parentLinks.studentId, studentId), isNull(schema.parentLinks.revokedAt)));
}

/** Agregace pro rodiče. Žádné odpovědi, fotky ani chat. */
export async function childrenOverview(parentId: string) {
  const rows = await db().select({ student: schema.students }).from(schema.parentLinks)
    .innerJoin(schema.students, eq(schema.students.id, schema.parentLinks.studentId))
    .where(and(eq(schema.parentLinks.parentId, parentId), isNull(schema.parentLinks.revokedAt)))
    .orderBy(asc(schema.parentLinks.createdAt));
  return Promise.all(rows.map(async ({ student }) => {
    const p = await progress(student);
    // čas se v tréninku měří tiše; pokus delší než 15 min počítáme jako 15 (odešel od stolu)
    const [m] = await db().select({ ms: sql<number>`coalesce(sum(least(${schema.attempts.timeSpentMs}, 900000)),0)::int` }).from(schema.attempts)
      .where(and(eq(schema.attempts.studentId, student.id), gte(schema.attempts.createdAt, new Date(Date.now() - 7 * 86_400_000))));
    const [w] = await db().select({ n: sql<number>`coalesce(sum(${schema.dailyActivity.itemsDone}),0)::int` }).from(schema.dailyActivity)
      .where(and(eq(schema.dailyActivity.studentId, student.id), gte(schema.dailyActivity.date, p.week[0]!.date)));
    const itemsWeek = w?.n ?? 0;
    return {
      studentId: student.id,
      nickname: student.nickname,
      examDate: student.examDate,
      targetPoints: student.targetPoints,
      streak: p.streak, week: p.week, itemsWeek,
      minutesWeek: Math.round(Number(m?.ms ?? 0) / 60_000),
      solved: p.solved, poolSize: p.poolSize,
      estimate: p.estimate, pace: p.pace, map: p.map,
    };
  }));
}
