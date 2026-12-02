import "server-only";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { db } from "./db";
import { RECOVERY_WORDS } from "./recovery-words";

// AGENTS.md pravidlo 5: identita = náhodný token vydaný serverem, žádný fingerprinting, žádná osobní data.
export const COOKIE = "cl_dev";
const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export function pepper() {
  const p = process.env.RECOVERY_PEPPER;
  if (!p && process.env.NODE_ENV === "production") throw new Error("RECOVERY_PEPPER is required in production");
  return p ?? "dev-only-pepper";
}
export function normalizeRecovery(code: string) {
  return code.toLocaleLowerCase("cs-CZ").normalize("NFD").replace(/\p{Diacritic}/gu, "").split(/[^a-z0-9]+/).filter(Boolean).join("-");
}
const hashRecovery = (code: string) => createHmac("sha256", pepper()).update(normalizeRecovery(code)).digest("hex");

/** 4 slova + dvojčíslí, např. „kocka-raketa-mrak-pizza-42“ (~37 bitů, chráněno HMAC s pepřem a rate-limitem). */
export function newRecoveryCode() {
  const w = Array.from({ length: 4 }, () => RECOVERY_WORDS[randomInt(RECOVERY_WORDS.length)]);
  return [...w, String(randomInt(10, 100))].join("-");
}

async function setCookie(token: string, name = COOKIE) {
  (await cookies()).set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    // V produkci vždy secure; výjimka jen pro lokální http běh (PUBLIC_BASE_URL=http://...).
    secure: process.env.NODE_ENV === "production" && !(process.env.PUBLIC_BASE_URL ?? "").startsWith("http://"),
    path: "/",
    maxAge: 60 * 60 * 24 * 400,
  });
}

export { setCookie };

export async function createStudent() {
  const token = randomBytes(32).toString("base64url");
  const recovery = newRecoveryCode();
  const [s] = await db().insert(schema.students).values({ deviceTokenHash: hashToken(token), recoveryHash: hashRecovery(recovery) }).returning();
  await db().insert(schema.streaks).values({ studentId: s!.id });
  await setCookie(token);
  return { student: s!, recovery };
}

export async function currentStudent() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [s] = await db().select().from(schema.students).where(eq(schema.students.deviceTokenHash, hashToken(token)));
  return s ?? null;
}

/** Přenos na nové zařízení: nový token pro existujícího žáka, starý přestane platit. */
export async function recoverStudent(code: string) {
  const [s] = await db().select().from(schema.students).where(eq(schema.students.recoveryHash, hashRecovery(code)));
  if (!s) return null;
  const token = randomBytes(32).toString("base64url");
  await db().update(schema.students).set({ deviceTokenHash: hashToken(token) }).where(eq(schema.students.id, s.id));
  await setCookie(token);
  return s;
}

/** Vygeneruje nový záchranný kód (starý přestane platit) — kód se nikde neukládá v čitelné podobě. */
export async function rotateRecovery(studentId: string) {
  const recovery = newRecoveryCode();
  await db().update(schema.students).set({ recoveryHash: hashRecovery(recovery) }).where(eq(schema.students.id, studentId));
  return recovery;
}
