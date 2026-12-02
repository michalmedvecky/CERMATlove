import { QUICK, type QuickAction } from "@cermatlove/llm";
import { tutorHistory, tutorSend } from "@/lib/server/tutor";
import { handle, json, requireStudent } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 90;

export const GET = handle(async (_req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const s = await requireStudent();
  return json(await tutorHistory(s, decodeURIComponent((await ctx.params).id)));
});

const STATUS = { unavailable: 503, not_found: 404, limit: 429, bad_request: 400, llm_error: 502 } as const;
export const POST = handle(async (req: Request, ctx: { params: Promise<{ id: string }> }) => {
  const s = await requireStudent();
  if (!rateLimit(`tutor:${s.id}`, 8, 60_000)) return json({ error: "rate_limited" }, 429);
  const b = (await req.json().catch(() => ({}))) as { message?: unknown; quick?: unknown };
  const quick = typeof b.quick === "string" && b.quick in QUICK ? (b.quick as QuickAction) : undefined;
  const message = typeof b.message === "string" ? b.message : undefined;
  const r = await tutorSend(s, decodeURIComponent((await ctx.params).id), { message, quick });
  return r.ok ? json(r) : json({ error: r.error }, STATUS[r.error]);
});
