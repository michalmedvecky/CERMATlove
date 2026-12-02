import { createPhotoSession, publicBaseUrl } from "@/lib/server/photo";
import { publicItem } from "@/lib/server/learning";
import { llm } from "@/lib/server/llm";
import { storageConfigured } from "@/lib/server/storage";
import { rateLimit } from "@/lib/server/rate-limit";
import { handle, json, requireStudent } from "@/lib/server/http";

export const dynamic = "force-dynamic";
/** Nová relace focení: vrátí QR (SVG) s jednorázovou URL /u/<token>. */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const s = await requireStudent();
  if (!llm() || !storageConfigured()) return json({ error: "photo_unavailable" }, 503);
  if (!rateLimit(`photo:${s.id}`, 30, 3600_000)) return json({ error: "rate_limited" }, 429);
  const item = await publicItem(decodeURIComponent((await ctx.params).id));
  if (!item) return json({ error: "not_found" }, 404);
  const p = await createPhotoSession(s.id, item.id, publicBaseUrl(req));
  return json({ id: p.id, url: p.url, qrSvg: p.qrSvg, expiresAt: p.expiresAt });
});
