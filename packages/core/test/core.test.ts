import { describe, expect, it } from "vitest";
import { onGoalMet, displayedStreak, masteryLevel, updateRating, dailyMix, pace, estimatePoints, localDate, type StreakState, type PoolItem } from "../src";

const s0: StreakState = { current: 0, longest: 0, freezesAvailable: 0, lastGoalDate: null };

describe("streak", () => {
  it("counts consecutive days", () => {
    let s = onGoalMet(s0, "2026-12-01").state;
    s = onGoalMet(s, "2026-12-02").state;
    expect(s.current).toBe(2);
    expect(onGoalMet(s, "2026-12-02").state).toBe(s); // podruhé týž den nic
  });
  it("chill pass bridges one missed day, otherwise resets", () => {
    const withFreeze = { current: 5, longest: 5, freezesAvailable: 1, lastGoalDate: "2026-12-01" };
    const r = onGoalMet(withFreeze, "2026-12-03");
    expect(r.freezeUsed).toBe(true);
    expect(r.state.current).toBe(6);
    expect(onGoalMet({ ...withFreeze, freezesAvailable: 0 }, "2026-12-03").state.current).toBe(1);
  });
  it("earns a chill pass every 7 days", () => {
    expect(onGoalMet({ current: 6, longest: 6, freezesAvailable: 0, lastGoalDate: "2026-12-01" }, "2026-12-02").state.freezesAvailable).toBe(1);
  });
  it("shows streak at risk the day after", () => {
    expect(displayedStreak({ ...s0, current: 3, lastGoalDate: "2026-12-01" }, "2026-12-02")).toEqual({ current: 3, atRisk: true });
    expect(displayedStreak({ ...s0, current: 3, lastGoalDate: "2026-11-28" }, "2026-12-02").current).toBe(0);
  });
  it("local date respects Prague time", () => {
    expect(localDate(new Date("2026-12-01T23:30:00Z"), "Europe/Prague")).toBe("2026-12-02");
  });
});

describe("mastery", () => {
  it("goes up on correct and down on wrong", () => {
    expect(updateRating(1000, 0, 2, 1)).toBeGreaterThan(1000);
    expect(updateRating(1000, 0, 2, 0)).toBeLessThan(1000);
    expect(masteryLevel(1000, 0)).toBe(0);
    expect(masteryLevel(1400, 3)).toBe(5);
  });
});

const pool: (PoolItem & { maxPoints: number })[] = [
  { id: "a", skillId: "m.x", nodeId: "m", difficulty: 1, subject: "M", maxPoints: 1 },
  { id: "b", skillId: "m.y", nodeId: "m", difficulty: 3, subject: "M", maxPoints: 1 },
  { id: "c", skillId: "m.y", nodeId: "m", difficulty: 2, subject: "M", maxPoints: 2 },
  { id: "d", skillId: "cj.z", nodeId: "cj", difficulty: 2, subject: "CJ", maxPoints: 1 },
];

describe("daily mix", () => {
  it("never repeats solved items and fills to size", () => {
    const h = new Map([["a", { lastCorrect: true, lastAt: "2026-12-01", everCorrect: true }]]);
    const mix = dailyMix(pool, h, new Map(), 3, "2026-12-02", "s1");
    expect(mix).toHaveLength(3);
    expect(mix.map((m) => m.id)).not.toContain("a");
    expect(new Set(mix.map((m) => m.id)).size).toBe(3);
  });
  it("brings back yesterday's mistake as review", () => {
    const h = new Map([["b", { lastCorrect: false, lastAt: "2026-12-01", everCorrect: false }]]);
    expect(dailyMix(pool, h, new Map([["m.y", 900]]), 3, "2026-12-02", "s").some((m) => m.id === "b" && m.reason === "review")).toBe(true);
  });
  it("is stable within a day", () => {
    expect(dailyMix(pool, new Map(), new Map(), 2, "2026-12-02", "x")).toEqual(dailyMix(pool, new Map(), new Map(), 2, "2026-12-02", "x"));
  });
});

describe("forecast", () => {
  it("estimates higher points with higher ratings", () => {
    expect(estimatePoints(pool, new Map([["m.x", 1400], ["m.y", 1400]]), "M")).toBeGreaterThan(estimatePoints(pool, new Map(), "M"));
  });
  it("computes pace status", () => {
    expect(pace({ today: "2026-12-02", examDate: "2027-04-12", openItems: 130, itemsLast7Days: 21 }).status).toBe("on_track");
    const p = pace({ today: "2026-12-02", examDate: "2026-12-12", openItems: 100, itemsLast7Days: 7 });
    expect(p.status).toBe("behind");
    expect(p.extraPerDay).toBe(9);
  });
});
