import { eq } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { db } from "@/lib/server/db";
import { getObject } from "@/lib/server/storage";

export const dynamic = "force-dynamic";
// Obrázky úloh. Servíruje jen soubory evidované v media_assets (ověřené importem), nic jiného z disku.
export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const rel = `media/${path.join("/")}`; // URL /media/xx/<sha>.png
  if (!/^media\/[0-9a-f]{2}\/[0-9a-f]{64}\.png$/.test(rel)) return new Response("not found", { status: 404 });
  const [asset] = await db().select().from(schema.mediaAssets).where(eq(schema.mediaAssets.path, rel));
  if (!asset) return new Response("not found", { status: 404 });
  const file = await getObject(asset.storageKey);
  if (!file) return new Response("not found", { status: 404 });
  return new Response(new Uint8Array(file), { headers: { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" } });
}
