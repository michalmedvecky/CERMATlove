import { describe, expect, it, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { verifyCorpus, SUPPORTED_SCORE_RULES, KNOWN_POLICIES } from "../verify.mjs";
import * as grading from "@cermatlove/grading";

const sha = (b: string | Buffer) => createHash("sha256").update(b).digest("hex");

function makeCorpus(rows: any[], tamper?: (dir: string) => void) {
  const dir = mkdtempSync(join(tmpdir(), "corpus-"));
  const png = Buffer.from("fake-png");
  const pngSha = sha(png);
  const mediaPath = `media/${pngSha.slice(0, 2)}/${pngSha}.png`;
  mkdirSync(join(dir, "media", pngSha.slice(0, 2)), { recursive: true });
  writeFileSync(join(dir, mediaPath), png);
  const files: Record<string, string | Buffer> = {
    "START_HERE.md": "x", "FIELD_GUIDE.md": "x", "schema.json": "{}", "omitted.jsonl": "", "sources.jsonl": "",
    "approved.jsonl": rows.map((r) => JSON.stringify(r({ mediaPath, pngSha }))).join("\n"),
  };
  for (const [p, c] of Object.entries(files)) writeFileSync(join(dir, p), c);
  const manifest = { counts: { approved: rows.length }, files: [...Object.entries(files).map(([p, c]) => ({ path: p, sha256: sha(c) })), { path: mediaPath, sha256: pngSha }] };
  writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));
  tamper?.(dir);
  return dir;
}

const good = (over: any = {}) => ({ mediaPath, pngSha }: any) => ({
  id: "cermat:M9A_2025_regular:1", status: "approved", autoGradable: true, subject: "M", answerType: "short_numeric",
  officialCommentary: null, pedagogicalHelp: { hint: "h", explanation: "e", status: "separately_reviewed_not_official_solution" },
  displayMedia: [{ role: "question", order: 0, path: mediaPath, sha256: pngSha }],
  grading: { scoreRule: "numeric_exact_1_point", normalizationPolicy: KNOWN_POLICIES[1], acceptedInputs: ["1"], canonicalAnswer: "1", itemMaxPoints: 1 },
  source: { documents: [{ role: "test", sourceStatus: "verified", bundlePath: "sources/aa/x.pdf", sha256: "a".repeat(64) }] },
  question: { sharedStimuli: [] }, evidence: {},
  ...over,
});

describe("verifyCorpus", () => {
  it("accepts a clean corpus", () => {
    const r = verifyCorpus(makeCorpus([good()]));
    expect(r.ok).toBe(true);
    expect(r.items).toHaveLength(1);
  });
  it("excludes candidate-like rows (needs_review / not autoGradable)", () => {
    const r = verifyCorpus(makeCorpus([good({ status: "needs_review", autoGradable: false })]));
    expect(r.items).toHaveLength(0);
    expect(r.excluded[0]!.reasons[0]).toMatch(/approved/);
  });
  it("excludes rows whose source document is not verified", () => {
    const r = verifyCorpus(makeCorpus([good({ source: { documents: [{ role: "key", sourceStatus: "unavailable_or_changed", bundlePath: null }] } })]));
    expect(r.items).toHaveLength(0);
  });
  it("excludes rows with a linked officialCommentary (no validated link may exist)", () => {
    expect(verifyCorpus(makeCorpus([good({ officialCommentary: { url: "x" } })])).items).toHaveLength(0);
  });
  it("stops everything when a file hash does not match the manifest", () => {
    const r = verifyCorpus(makeCorpus([good()], (d) => writeFileSync(join(d, "START_HERE.md"), "tampered")));
    expect(r.ok).toBe(false);
    expect(r.errors[0]).toMatch(/sha mismatch/);
  });
  it("keeps rule list in sync with the grading package", () => {
    expect([...SUPPORTED_SCORE_RULES].sort()).toEqual([...grading.SUPPORTED_SCORE_RULES].sort());
    expect(KNOWN_POLICIES).toEqual([grading.CHOICE_NORMALIZATION_POLICY, grading.NUMERIC_NORMALIZATION_POLICY]);
  });
});
