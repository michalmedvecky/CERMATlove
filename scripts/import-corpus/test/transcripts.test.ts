import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readTranscripts } from "../transcripts";

const A = "a".repeat(64), B = "b".repeat(64);
const row = (over: any = {}) => {
  const markdown = over.markdown ?? "**Otázka?**\n\nA) jedna\n";
  return { sha256: A, role: "question", format: "cermatlove-md-v1", markdown, markdownSha256: createHash("sha256").update(markdown).digest("hex"),
    check: { method: "pdf_text_layer_greedy_v1", precision: 1, recall: 0.99, threshold: 0.97 }, status: "auto_checked", ...over };
};
const dirWith = (rows: any[] | null) => {
  const d = mkdtempSync(join(tmpdir(), "tr-"));
  if (rows) writeFileSync(join(d, "transcripts.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  return d;
};

describe("readTranscripts", () => {
  it("bez souboru nic nedělá", () => {
    expect(readTranscripts(dirWith(null), new Set([A]))).toEqual({ rows: [], errors: [], present: false });
  });
  it("načte platný řádek", () => {
    const r = readTranscripts(dirWith([row()]), new Set([A]));
    expect(r.errors).toEqual([]);
    expect(r.rows[0]).toMatchObject({ sha256: A, status: "auto_checked" });
  });
  it("přepis pod prahem nebo s nízkým prahem nikdy není auto_checked", () => {
    const r = readTranscripts(dirWith([row({ check: { method: "m", precision: 0.9, recall: 1, threshold: 0.97 } }), row({ sha256: B, check: { method: "m", precision: 0.6, recall: 1, threshold: 0.5 } })]), new Set([A, B]));
    expect(r.rows.map((x) => x.status)).toEqual(["check_failed", "check_failed"]);
  });
  it("odmítne neznámý obrázek, duplicitu, cizí formát a změněný text", () => {
    const r = readTranscripts(dirWith([row({ sha256: B }), row(), row(), row({ sha256: B, format: "x" }), { ...row(), markdown: "jiný text" }]), new Set([A]));
    expect(r.errors).toHaveLength(4);
  });
});
