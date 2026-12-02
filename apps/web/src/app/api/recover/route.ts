import { recoverStudent } from "@/lib/server/identity";
import { handle, json } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const POST = handle(async (req: Request) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!rateLimit(`recover:${ip}`, 10, 15 * 60_000)) return json({ error: "too_many_attempts" }, 429);
  const { code } = (await req.json().catch(() => ({}))) as { code?: string };
  if (!code || code.length > 120) return json({ error: "bad_request" }, 400);
  const s = await recoverStudent(code);
  return s ? json({ ok: true }) : json({ error: "unknown_code" }, 404);
});
