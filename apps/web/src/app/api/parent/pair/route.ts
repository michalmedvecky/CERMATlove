import { pairParent } from "@/lib/server/parent";
import { rateLimit } from "@/lib/server/rate-limit";
import { handle, json } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  if (!rateLimit(`parent-pair:${ip}`, 10, 15 * 60_000)) return json({ error: "rate_limited" }, 429);
  const b = (await req.json().catch(() => ({}))) as { code?: unknown };
  if (typeof b.code !== "string" || b.code.length > 20) return json({ error: "bad_request" }, 400);
  const p = await pairParent(b.code);
  return p ? json({ ok: true }) : json({ error: "invalid_code" }, 404);
});
