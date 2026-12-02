import { createPairingCode, linkedParents, revokeAllParents } from "@/lib/server/parent";
import { rateLimit } from "@/lib/server/rate-limit";
import { handle, json, requireStudent } from "@/lib/server/http";

export const dynamic = "force-dynamic";
/** Žák: kolik rodičů je propojeno. */
export const GET = handle(async () => {
  const s = await requireStudent();
  return json({ linked: await linkedParents(s.id) });
});
/** Žák: nový párovací kód pro rodiče (24 h). */
export const POST = handle(async () => {
  const s = await requireStudent();
  if (!rateLimit(`pairing:${s.id}`, 10, 3600_000)) return json({ error: "rate_limited" }, 429);
  return json(await createPairingCode(s.id));
});
/** Žák: odpojí všechny rodiče. */
export const DELETE = handle(async () => {
  const s = await requireStudent();
  await revokeAllParents(s.id);
  return json({ ok: true });
});
