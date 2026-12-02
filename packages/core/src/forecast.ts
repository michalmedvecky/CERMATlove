import { pCorrect } from "./mastery";
import { daysBetween } from "./streak";
import type { PoolItem } from "./mix";

export const TEST_MAX_POINTS = 50;

/** Odhad bodů v testu (0–50) pro předmět: vážený průměr P(správně) přes schválené úlohy. */
export function estimatePoints(pool: (PoolItem & { maxPoints: number })[], ratings: Map<string, number>, subject: "CJ" | "M"): number {
  const items = pool.filter((i) => i.subject === subject);
  const total = items.reduce((s, i) => s + i.maxPoints, 0);
  if (!total) return 0;
  const exp = items.reduce((s, i) => s + i.maxPoints * pCorrect(ratings.get(i.skillId), i.difficulty), 0);
  return Math.round((TEST_MAX_POINTS * exp) / total);
}

export type PaceStatus = "no_deadline" | "done" | "on_track" | "tight" | "behind";

/**
 * Stíhá žák? Potřeba = zbývající nevyřešené úlohy / dny do zkoušky. Tempo = úlohy za posledních 7 dní / 7.
 * Vrací i kolik úloh denně navíc stačí, aby byl zpátky „v zeleným“.
 */
export function pace(opts: { today: string; examDate: string | null; openItems: number; itemsLast7Days: number }) {
  if (!opts.examDate) return { status: "no_deadline" as PaceStatus, daysLeft: null, neededPerDay: null, perDay: opts.itemsLast7Days / 7, extraPerDay: 0 };
  const daysLeft = Math.max(1, daysBetween(opts.today, opts.examDate));
  const perDay = opts.itemsLast7Days / 7;
  if (opts.openItems === 0) return { status: "done" as PaceStatus, daysLeft, neededPerDay: 0, perDay, extraPerDay: 0 };
  const neededPerDay = opts.openItems / daysLeft;
  const status: PaceStatus = perDay >= neededPerDay ? "on_track" : perDay >= neededPerDay * 0.6 ? "tight" : "behind";
  return { status, daysLeft, neededPerDay, perDay, extraPerDay: Math.max(0, Math.ceil(neededPerDay - perDay)) };
}
