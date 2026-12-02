import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { grade, normalizeNumericInput, NUMERIC_NORMALIZATION_POLICY, CHOICE_NORMALIZATION_POLICY, UnsupportedGradingError, type GradingKey } from "../src/index";

const numeric: GradingKey = {
  scoreRule: "numeric_exact_1_point",
  canonicalAnswer: "2,5",
  acceptedInputs: ["2,5", "2.5", "2,5 krát", "2,5krát", "2.5 krát", "2.5krát"],
  normalizationPolicy: NUMERIC_NORMALIZATION_POLICY,
  itemMaxPoints: 1,
};
const choice2: GradingKey = { scoreRule: "single_choice_exact_key_2_points", canonicalAnswer: "C", acceptedInputs: null, normalizationPolicy: CHOICE_NORMALIZATION_POLICY, itemMaxPoints: 2 };

describe("numeric_exact_1_point", () => {
  it("accepts reviewed inputs after whitespace/case normalization", () => {
    expect(grade(numeric, "  2,5   KRÁT ").isCorrect).toBe(true);
    expect(grade(numeric, "2.5").points).toBe(1);
  });
  it("rejects equivalent forms that are not reviewed", () => {
    expect(grade(numeric, "5/2").isCorrect).toBe(false);
    expect(grade(numeric, "2,50").isCorrect).toBe(false);
    expect(grade(numeric, "2 , 5").isCorrect).toBe(false);
  });
  it("empty answer is empty, not incorrect", () => {
    expect(grade(numeric, "   ").feedbackCode).toBe("empty");
  });
  it("normalizer only trims, collapses, case-folds", () => {
    expect(normalizeNumericInput(" 30\t°  ")).toBe("30 °");
  });
});

describe("single choice", () => {
  it("2-point choice gives 2 points on exact key", () => {
    expect(grade(choice2, "C")).toEqual({ isCorrect: true, points: 2, maxPoints: 2, feedbackCode: "correct" });
    expect(grade(choice2, "c").isCorrect).toBe(false);
  });
});

describe("refuses what it does not know", () => {
  it("unknown rule", () => {
    expect(() => grade({ ...choice2, scoreRule: "an_group_3_4_2_0" }, "A")).toThrow(UnsupportedGradingError);
  });
  it("unknown normalization policy", () => {
    expect(() => grade({ ...numeric, normalizationPolicy: "fuzzy" }, "2,5")).toThrow(UnsupportedGradingError);
  });
});

// Golden test: s CORPUS_DIR musí každá schválená úloha dát plné body za kanonickou odpověď.
const corpusDir = process.env.CORPUS_DIR;
const approvedPath = corpusDir ? join(corpusDir, "approved.jsonl") : "";
const hasCorpus = !!corpusDir && existsSync(approvedPath);
describe.skipIf(!hasCorpus)("golden: approved.jsonl", () => {
  const rows = (hasCorpus ? readFileSync(approvedPath, "utf8") : "").split("\n").filter(Boolean).map((l) => JSON.parse(l));
  it.each(rows.filter((r: any) => r.status === "approved" && r.autoGradable === true).map((r: any) => [r.id, r]))("%s", (_id, r: any) => {
    const res = grade(r.grading, r.grading.canonicalAnswer);
    expect(res.isCorrect).toBe(true);
    expect(res.points).toBe(r.grading.itemMaxPoints);
    for (const acc of r.grading.acceptedInputs ?? []) expect(grade(r.grading, acc).isCorrect).toBe(true);
  });
});
