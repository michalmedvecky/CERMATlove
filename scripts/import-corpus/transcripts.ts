// Textové přepisy obrázků zadání: <korpus>/transcripts.jsonl (volitelný soubor, mimo manifest korpusu).
// Každý řádek = jeden obrázek (klíč SHA-256 obrázku). Přepis nesmí nic přidat: do UI jde jen status=auto_checked,
// tj. přepis prošel automatickou kontrolou proti textové vrstvě oficiálního PDF (precision ≥ threshold).
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const TRANSCRIPT_FORMAT = "cermatlove-md-v1";
export interface TranscriptRow {
  sha256: string; format: string; markdown: string; status: "auto_checked" | "check_failed";
  check: { method: string; precision: number; recall: number; threshold: number };
}

/** Načte a zvaliduje transcripts.jsonl. Vadný řádek = chyba (import se nespustí), neznámý obrázek = chyba. */
export function readTranscripts(dir: string, knownMediaSha: Set<string>): { rows: TranscriptRow[]; errors: string[]; present: boolean } {
  const p = join(dir, "transcripts.jsonl");
  if (!existsSync(p)) return { rows: [], errors: [], present: false };
  const rows: TranscriptRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  readFileSync(p, "utf8").split("\n").forEach((line, i) => {
    if (!line.trim()) return;
    const at = `transcripts.jsonl:${i + 1}`;
    let r: any;
    try { r = JSON.parse(line); } catch { errors.push(`${at}: invalid JSON`); return; }
    if (typeof r.sha256 !== "string" || !/^[0-9a-f]{64}$/.test(r.sha256)) { errors.push(`${at}: bad sha256`); return; }
    if (!knownMediaSha.has(r.sha256)) { errors.push(`${at}: ${r.sha256.slice(0, 8)} is not an image of any importable item`); return; }
    if (seen.has(r.sha256)) { errors.push(`${at}: duplicate ${r.sha256.slice(0, 8)}`); return; }
    if (r.format !== TRANSCRIPT_FORMAT) { errors.push(`${at}: unknown format ${r.format}`); return; }
    if (typeof r.markdown !== "string" || !r.markdown.trim()) { errors.push(`${at}: empty markdown`); return; }
    if (r.markdownSha256 && createHash("sha256").update(r.markdown).digest("hex") !== r.markdownSha256) { errors.push(`${at}: markdownSha256 mismatch`); return; }
    const c = r.check ?? {};
    if (![c.precision, c.recall, c.threshold].every((x) => typeof x === "number") || typeof c.method !== "string") { errors.push(`${at}: bad check`); return; }
    // Status se odvozuje znovu z čísel: soubor si nemůže sám „povolit“ přepis pod prahem.
    const status = c.precision >= c.threshold && c.threshold >= 0.97 && r.status === "auto_checked" ? "auto_checked" : "check_failed";
    seen.add(r.sha256);
    rows.push({ sha256: r.sha256, format: r.format, markdown: r.markdown, status, check: { method: c.method, precision: c.precision, recall: c.recall, threshold: c.threshold } });
  });
  return { rows, errors, present: true };
}
