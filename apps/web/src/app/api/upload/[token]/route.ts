import { MAX_PHOTO_BYTES, photoByToken, processUpload, uploadable } from "@/lib/server/photo";
import { rateLimit } from "@/lib/server/rate-limit";
import { handle, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 90;
/** Nahrání fotky z mobilu. Autorizace = jednorázový token z QR (mobil nemusí mít cookie žáka). */
export const POST = handle(async (req: Request, ctx: { params: Promise<{ token: string }> }) => {
  const row = await photoByToken((await ctx.params).token);
  if (!row) return json({ error: "not_found" }, 404);
  if (!uploadable(row)) return json({ error: row.status === "done" ? "already_done" : "expired" }, 410);
  if (!rateLimit(`upload:${row.id}`, 5, 15 * 60_000)) return json({ error: "rate_limited" }, 429);
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_PHOTO_BYTES + 64_000) return json({ error: "too_large" }, 413);
  const form = await req.formData().catch(() => null);
  const file = form?.get("photo");
  if (!(file instanceof Blob) || file.size === 0) return json({ error: "no_file" }, 400);
  if (file.size > MAX_PHOTO_BYTES) return json({ error: "too_large" }, 413);
  const r = await processUpload(row, new Uint8Array(await file.arrayBuffer()));
  return json(r.status === "done" ? { status: "done" } : { status: "failed", error: r.error });
});
