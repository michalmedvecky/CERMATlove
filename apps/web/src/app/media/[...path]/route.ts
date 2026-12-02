import { eq } from "drizzle-orm";
import { schema } from "@cermatlove/db";
import { db } from "@/lib/server/db";
import { getObject } from "@/lib/server/storage";
import { cropPng, rect, type Rect } from "@/lib/server/crop";

export const dynamic = "force-dynamic";
const HEADERS = { "content-type": "image/png", "cache-control": "public, max-age=31536000, immutable" };

// Obrázky úloh. Servíruje jen soubory evidované v media_assets (ověřené importem), nic jiného z disku.
export async function GET(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const rel = `media/${path.join("/")}`; // URL /media/xx/<sha>.png
  if (!/^media\/[0-9a-f]{2}\/[0-9a-f]{64}\.png$/.test(rel)) return new Response("not found", { status: 404 });
  const q = new URL(req.url).searchParams;
  const c = q.has("c") ? rect(q.get("c")) : null;
  const masks = (q.get("m") ?? "").split(";").filter(Boolean).map(rect);
  if ((q.has("c") && !c) || masks.length > 8 || masks.some((m) => !m)) return new Response("bad crop", { status: 400 });
  const [asset] = await db().select().from(schema.mediaAssets).where(eq(schema.mediaAssets.path, rel));
  if (!asset) return new Response("not found", { status: 404 });
  const file = await getObject(asset.storageKey);
  if (!file) return new Response("not found", { status: 404 });
  if (!c) return new Response(new Uint8Array(file), { headers: HEADERS });
  const out = await cropPng(new Uint8Array(file), c, masks as Rect[]);
  return out ? new Response(out, { headers: HEADERS }) : new Response("bad crop", { status: 400 });
}
