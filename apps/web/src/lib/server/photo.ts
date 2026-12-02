import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { and, desc, eq, isNull, lt, or } from "drizzle-orm";
import QRCode from "qrcode";
import sharp from "sharp";
import { schema } from "@cermatlove/db";
import { UNREADABLE, type Extraction } from "@cermatlove/llm";
import { db } from "./db";
import { itemImages, itemWithKey, llm } from "./llm";
import { deleteObject, putObject } from "./storage";

// ARCHITECTURE.md „Upload fotky“. Token = jednorázová URL /u/<token>, platnost 15 min, vázaná na žáka + úlohu.
export const PHOTO_TOKEN_TTL_MS = 15 * 60_000;
export const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
export const CONFIDENCE_OK = 0.8;
const hash = (t: string) => createHash("sha256").update(t).digest("hex");
const retentionMs = () => Math.max(1, Number(process.env.PHOTO_RETENTION_HOURS ?? 24)) * 3600_000;

export function publicBaseUrl(req: Request) {
  const env = process.env.PUBLIC_BASE_URL;
  if (env) return env.replace(/\/$/, "");
  const u = new URL(req.url);
  return `${u.protocol}//${u.host}`;
}

export async function createPhotoSession(studentId: string, itemId: string, baseUrl: string) {
  await cleanupPhotos().catch((e) => console.error("photo cleanup", e));
  const token = randomBytes(24).toString("base64url");
  const [row] = await db().insert(schema.photoUploads).values({ studentId, itemId, tokenHash: hash(token), expiresAt: new Date(Date.now() + PHOTO_TOKEN_TTL_MS) }).returning();
  const url = `${baseUrl}/u/${token}`;
  const qrSvg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: "#14101f", light: "#ffffff" } });
  return { id: row!.id, token, url, qrSvg, expiresAt: row!.expiresAt };
}

export async function photoByToken(token: string) {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const [row] = await db().select().from(schema.photoUploads).where(eq(schema.photoUploads.tokenHash, hash(token)));
  return row ?? null;
}

export function uploadable(row: typeof schema.photoUploads.$inferSelect) {
  return row.expiresAt.getTime() > Date.now() && (row.status === "waiting" || row.status === "failed");
}

/** Odstraní EXIF (sharp metadata standardně zahazuje), otočí podle orientace a zmenší. */
export async function normalizePhoto(input: Uint8Array) {
  return new Uint8Array(await sharp(input, { failOn: "error" }).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 82, mozjpeg: true }).toBuffer());
}

/** Nahrání + čtení odpovědi. Běží synchronně v requestu (fronta/worker až bude potřeba). */
export async function processUpload(row: typeof schema.photoUploads.$inferSelect, bytes: Uint8Array) {
  const provider = llm();
  if (!provider) throw new Error("llm not configured");
  const it = await itemWithKey(row.itemId);
  if (!it) throw new Error("item missing");
  let jpeg: Uint8Array;
  try { jpeg = await normalizePhoto(bytes); } catch { return fail(row.id, "not_an_image"); }
  const key = `uploads/${row.id}.jpg`;
  await putObject(key, jpeg, "image/jpeg");
  await db().update(schema.photoUploads).set({ status: "processing", storageKey: key, error: null }).where(eq(schema.photoUploads.id, row.id));
  let result: Extraction;
  try {
    result = await provider.extractAnswer({
      photo: { mime: "image/jpeg", data: jpeg, label: "photo" },
      itemImages: await itemImages(it.item.displayMedia),
      prompt: it.item.prompt,
      answerFormat: it.item.answerType === "single_choice"
        ? { type: "single_choice", optionIds: ((it.item.options as { id: string }[] | null) ?? []).map((o) => o.id) }
        : { type: "short_numeric", unit: it.item.answerUnit },
    });
  } catch (e) {
    console.error("vision extraction failed", (e as Error).message);
    return fail(row.id, "llm_error");
  }
  if (result.unreadable || !result.finalAnswer.trim()) {
    // nečitelné = dá se vyfotit znovu na stejný QR
    await db().update(schema.photoUploads).set({ status: "failed", error: "unreadable", result: { ...UNREADABLE, steps: result.steps } }).where(eq(schema.photoUploads.id, row.id));
    return { status: "failed" as const, error: "unreadable" };
  }
  await db().update(schema.photoUploads).set({ status: "done", result }).where(eq(schema.photoUploads.id, row.id));
  return { status: "done" as const, result };
}

async function fail(id: string, error: string) {
  await db().update(schema.photoUploads).set({ status: "failed", error }).where(eq(schema.photoUploads.id, id));
  return { status: "failed" as const, error };
}

export async function photoForStudent(studentId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await db().select().from(schema.photoUploads).where(and(eq(schema.photoUploads.id, id), eq(schema.photoUploads.studentId, studentId)));
  return row ?? null;
}

/** Kroky z poslední fotky žáka k úloze (pro tutora). */
export async function lastPhotoSteps(studentId: string, itemId: string) {
  const [row] = await db().select({ result: schema.photoUploads.result }).from(schema.photoUploads)
    .where(and(eq(schema.photoUploads.studentId, studentId), eq(schema.photoUploads.itemId, itemId), eq(schema.photoUploads.status, "done")))
    .orderBy(desc(schema.photoUploads.createdAt)).limit(1);
  const steps = (row?.result as Extraction | null)?.steps;
  return steps?.length ? steps : null;
}

/** Smaže fotky starší než PHOTO_RETENTION_HOURS (řádek zůstane, bez souboru). */
export async function cleanupPhotos(now = Date.now()) {
  const old = await db().select({ id: schema.photoUploads.id, key: schema.photoUploads.storageKey }).from(schema.photoUploads)
    .where(and(isNull(schema.photoUploads.deletedAt), lt(schema.photoUploads.createdAt, new Date(now - retentionMs())))).limit(200);
  for (const o of old) {
    if (o.key) await deleteObject(o.key).catch(() => undefined);
    await db().update(schema.photoUploads).set({ storageKey: null, deletedAt: new Date(now) }).where(eq(schema.photoUploads.id, o.id));
  }
  // neuskutečněné relace po expiraci uzavřeme
  await db().update(schema.photoUploads).set({ status: "failed", error: "expired" })
    .where(and(or(eq(schema.photoUploads.status, "waiting"), eq(schema.photoUploads.status, "processing")), lt(schema.photoUploads.expiresAt, new Date(now - 3600_000))));
  return old.length;
}
