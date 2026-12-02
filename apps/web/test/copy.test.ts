import { describe, expect, it } from "vitest";
import { ulohy, copy, NODE_LABELS, SKILL_LABELS } from "../src/copy/cs";

describe("copy", () => {
  it("Czech plurals", () => {
    expect([1, 2, 4, 5, 11].map(ulohy)).toEqual(["1 úlohu", "2 úlohy", "4 úlohy", "5 úloh", "11 úloh"]);
    expect(copy.home.streakDays(1)).toBe("den v kuse");
    expect(copy.home.streakDays(3)).toBe("dny v kuse");
    expect(copy.home.streakDays(12)).toBe("dní v kuse");
  });
  it("never says 'tohle ti nejde' (docs/BRAND.md)", () => {
    expect(JSON.stringify(copy)).not.toMatch(/nejde/i);
  });
  it("has labels for every category in snapshot v1", () => {
    expect(Object.keys(NODE_LABELS)).toHaveLength(12);
    expect(Object.keys(SKILL_LABELS)).toHaveLength(51);
  });
});
