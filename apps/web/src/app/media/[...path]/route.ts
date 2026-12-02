import { readFile } from "node:fs/promises";
import { join, normalize } from "node:path";
import { eq } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { db } from "@/lib/server/db";

export const dynamic = "force-dynamic";
// Obrázky úloh. Servíruje jen soubory evidované v media_assets (ověřené importem), nic jiného z disku.
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const rel = `media/${path.join("/")}`; // URL /media/xx/<sha>.png
  if (!/^media\/[0-9a-f]{2}\/[0-9a-f]{64}\.png$/.test(rel)) return new Response("not found", { status: 404 });
  const [asset] = await db().select().from(schema.mediaAssets).where(eq(schema.mediaAssets.path, rel));
  if (!asset) return new Response("not found", { status: 404 });
  const file = await load(asset.storageKey);
  if (!file) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(file), { headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" } });
}

async function load(key: string): Promise<Uint8Array | null> {
  if (process.env.MEDIA_DIR) return readFile(normalize(join(process.env.MEDIA_DIR, key))).catch(() => null);
  if (!process.env.S3_BUCKET) return null;
  const { S3Client, GetObjectCommand } = await import("@aws-sdk/client-s3");
  const client = new S3Client({
    endpoint: process.env.S3_ENDPOINT, region: process.env.S3_REGION ?? "us-east-1", forcePathStyle: true,
    credentials: { accessKeyId: process.env.S3_ACCESS_KEY ?? "", secretAccessKey: process.env.S3_SECRET_KEY ?? "" },
  });
  const obj = await client.send(new GetObjectCommand({ Bucket: process.env.S3_BUCKET, Key: key })).catch(() => null);
  return obj?.Body ? obj.Body.transformToByteArray() : null;
}
