export interface StreakState {
  current: number;
  longest: number;
  freezesAvailable: number;
  lastGoalDate: string | null; // YYYY-MM-DD v časové zóně žáka
}

export const MAX_FREEZES = 2;
export const FREEZE_EVERY_DAYS = 7;

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

/** Lokální datum (YYYY-MM-DD) v dané zóně. */
export function localDate(now: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * Zavolat ve chvíli, kdy žák dnes poprvé splní denní cíl.
 * Mezera jednoho dne se překlene „chill passem“, pokud nějaký má. Každých 7 dní řady = +1 chill pass (max 2).
 */
export function onGoalMet(s: StreakState, today: string): { state: StreakState; freezeUsed: boolean } {
  if (s.lastGoalDate === today) return { state: s, freezeUsed: false };
  let current = 1;
  let freezes = s.freezesAvailable;
  let freezeUsed = false;
  if (s.lastGoalDate) {
    const gap = daysBetween(s.lastGoalDate, today);
    if (gap === 1) current = s.current + 1;
    else if (gap === 2 && freezes > 0) { current = s.current + 1; freezes -= 1; freezeUsed = true; }
  }
  if (current % FREEZE_EVERY_DAYS === 0) freezes = Math.min(MAX_FREEZES, freezes + 1);
  return { state: { current, longest: Math.max(s.longest, current), freezesAvailable: freezes, lastGoalDate: today }, freezeUsed };
}

/** Řada, jak ji vidí žák dnes (řada „spí“, pokud včera nesplnil a nemá jak ji zachránit). */
export function displayedStreak(s: StreakState, today: string): { current: number; atRisk: boolean } {
  if (!s.lastGoalDate) return { current: 0, atRisk: false };
  const gap = daysBetween(s.lastGoalDate, today);
  if (gap <= 0) return { current: s.current, atRisk: false };
  if (gap === 1) return { current: s.current, atRisk: true };
  if (gap === 2 && s.freezesAvailable > 0) return { current: s.current, atRisk: true };
  return { current: 0, atRisk: false };
}

export function xpFor(isCorrect: boolean, helpUsed: string): number {
  if (!isCorrect) return 5; // snaha se počítá
  return helpUsed === "none" ? 20 : 10;
}
