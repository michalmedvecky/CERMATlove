import "server-only";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, join, normalize, sep } from "node:path";

// Objektové úložiště: MEDIA_DIR (lokální vývoj) má přednost, jinak S3/MinIO (S3_BUCKET).
// Klíče: corpus/media/... (import korpusu), uploads/<id>.jpg (fotky řešení, mažou se po PHOTO_RETENTION_HOURS).

function fsPath(key: string) {
  const root = normalize(process.env.MEDIA_DIR!);
  const p = normalize(join(root, key));
  if (!p.startsWith(root.endsWith(sep) ? root : root + sep)) throw new Error("bad storage key");
  return p;
}

let s3: import("@aws-sdk/client-s3").S3Client | null = null;
async function client() {
  const { S3Client } = await import("@aws-sdk/client-s3");
  s3 ??= new S3Client({
    endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION ?? "us-east-1", forcePathStyle: true,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? "", secretAccessKey: process.env.S3_SECRET_KEY ?? "" },
  });
  return s3;
}

export const storageConfigured = () => !!(process.env.MEDIA_DIR || process.env.S3_BUCKET);

export async function getObject(key: string): Promise<Uint8Array | null> {
  if (process.env.MEDIA_DIR) return readFile(fsPath(key)).then((b) => new Uint8Array(b)).catch(() => null);
  if (!process.env.S3_BUCKET) return null;
  const { GetObjectCommand } = await import("@aws-sdk/client-s3");
  const obj = await (await client()).send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key })).catch(() => null);
  return obj?.Body ? obj.Body.transformToByteArray() : null;
}

export async function putObject(key: string, body: Uint8Array, contentType: string) {
  if (process.env.MEDIA_DIR) {
    const p = fsPath(key);
    await mkdir(dirname(p), { recursive: true });
    await writeFile(p, body);
    return;
  }
  if (!process.env.S3_BUCKET) throw new Error("storage not configured");
  const { PutObjectCommand } = await import("@aws-sdk/client-s3");
  await (await client()).send(new PutObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
}

export async function deleteObject(key: string) {
  if (process.env.MEDIA_DIR) { await rm(fsPath(key), { force: true }); return; }
  if (!process.env.S3_BUCKET) return;
  const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
  await (await client()).send(new DeleteObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key }));
}
