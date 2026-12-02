import { START_RATING } from "./mastery";

export interface PoolItem { id: string; skillId: string; nodeId: string; difficulty: number | null; subject: "CJ" | "M" }
export interface ItemHistory { lastCorrect: boolean; lastAt: string; everCorrect: boolean }

/** Deterministický pseudonáhodný generátor (stejný mix během dne). */
export function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 2 ** 32;
}

/**
 * Dnešní mix: 1× nejslabší dovednost, 1× opakování chyby (aspoň den stará), 1× „easy W“, zbytek nové úlohy.
 * Úlohy, které žák už dal správně, se do mixu nevrací.
 */
export function dailyMix(
  pool: PoolItem[],
  history: Map<string, ItemHistory>,
  ratings: Map<string, number>,
  size: number,
  today: string,
  seed: string,
): { id: string; reason: "weak" | "review" | "easy" | "new" }[] {
  const rnd = seeded(seed + today);
  const open = pool.filter((i) => !history.get(i.id)?.everCorrect);
  const picked: { id: string; reason: "weak" | "review" | "easy" | "new" }[] = [];
  const used = new Set<string>();
  const take = (it: PoolItem | undefined, reason: (typeof picked)[number]["reason"]) => {
    if (it && !used.has(it.id) && picked.length < size) { used.add(it.id); picked.push({ id: it.id, reason }); }
  };
  const shuffled = [...open].sort(() => rnd() - 0.5);
  const r = (s: string) => ratings.get(s) ?? START_RATING;

  // weak: nejnižší rating mezi dovednostmi, které už žák zkoušel; jinak náhodná nová
  const tried = shuffled.filter((i) => ratings.has(i.skillId) && !history.has(i.id));
  take([...tried].sort((a, b) => r(a.skillId) - r(b.skillId))[0], "weak");
  // review: chybně řešené, poslední pokus nejméně den starý
  take(shuffled.find((i) => { const h = history.get(i.id); return h && !h.lastCorrect && h.lastAt < today; }), "review");
  // easy W: nejnižší obtížnost mezi novými
  take([...shuffled].filter((i) => !history.has(i.id)).sort((a, b) => (a.difficulty ?? 2) - (b.difficulty ?? 2))[0], "easy");
  for (const it of shuffled) if (!history.has(it.id)) take(it, "new");
  for (const it of shuffled) take(it, "review");
  return picked;
}
