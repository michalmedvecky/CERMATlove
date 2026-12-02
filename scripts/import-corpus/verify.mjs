#!/usr/bin/env node
// corpus:verify — bez závislostí (běží lokálně, na Macu i v K8s jobu). Nic nezapisuje.
// Pravidla: AGENTS.md 1–2, korpus START_HERE.md + FIELD_GUIDE.md.
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

// Musí odpovídat packages/grading/src/index.ts (hlídá test scripts/import-corpus/verify.test.ts).
export const SUPPORTED_SCORE_RULES = ["single_choice_exact_key_1_point", "single_choice_exact_key_2_points", "numeric_exact_1_point"];
export const KNOWN_POLICIES = [
  "exact reviewed option/vector",
  "Trim outer whitespace; collapse internal whitespace; case-fold unit text. Accept only reviewed exact strings after this normalization. No arithmetic expressions, alternate units or fuzzy equivalence.",
];
const META_FILES = ["START_HERE.md", "FIELD_GUIDE.md", "schema.json", "approved.jsonl", "omitted.jsonl", "sources.jsonl"];
const HELP_STATUS = "separately_reviewed_not_official_solution";

const sha256File = (p) => createHash("sha256").update(readFileSync(p)).digest("hex");
const readJsonl = (p) => readFileSync(p, "utf8").split("\n").filter((l) => l.trim()).map((l, i) => {
  try { return JSON.parse(l); } catch { throw new Error(`${p}:${i + 1} is not valid JSON`); }
});

function* regionsOf(row) {
  for (const list of Object.values(row.evidence ?? {})) for (const g of list ?? []) yield g;
  for (const s of row.question?.sharedStimuli ?? []) for (const g of s.regions ?? []) yield g;
}

/**
 * @param {string} dir korpus
 * @param {{ full?: boolean, requireDocuments?: boolean }} opts full = ověřit SHA všech souborů v manifestu
 */
export function verifyCorpus(dir, opts = {}) {
  dir = resolve(dir);
  const errors = []; // integrita → celý import STOP
  const excluded = []; // jednotlivá úloha vyřazena
  const manifestPath = join(dir, "manifest.json");
  if (!existsSync(manifestPath)) return { ok: false, errors: ["manifest.json missing"], items: [], excluded };
  const manifestRaw = readFileSync(manifestPath);
  const manifest = JSON.parse(manifestRaw.toString("utf8"));
  const manifestSha256 = createHash("sha256").update(manifestRaw).digest("hex");
  const byPath = new Map(manifest.files.map((f) => [f.path, f]));
  const checked = new Map(); // path -> true/false

  const checkFile = (path, expectedSha) => {
    const key = `${path}|${expectedSha ?? ""}`;
    if (checked.has(key)) return checked.get(key);
    const entry = byPath.get(path);
    let ok = true;
    if (!entry) { errors.push(`${path}: not in manifest`); ok = false; }
    else if (expectedSha && entry.sha256 !== expectedSha) { errors.push(`${path}: row sha ${expectedSha} != manifest ${entry.sha256}`); ok = false; }
    else if (!existsSync(join(dir, path))) { errors.push(`${path}: missing on disk`); ok = false; }
    else if (sha256File(join(dir, path)) !== entry.sha256) { errors.push(`${path}: sha mismatch with manifest`); ok = false; }
    checked.set(key, ok);
    return ok;
  };

  for (const f of META_FILES) checkFile(f);
  if (opts.full) for (const f of manifest.files) checkFile(f.path);
  if (errors.length) return { ok: false, errors, items: [], excluded, manifestSha256 };

  const rows = readJsonl(join(dir, "approved.jsonl"));
  const items = [];
  const seen = new Set();
  for (const row of rows) {
    const why = [];
    if (row.status !== "approved" || row.autoGradable !== true) why.push("not approved && autoGradable");
    if (seen.has(row.id)) why.push("duplicate id");
    seen.add(row.id);
    const g = row.grading ?? {};
    if (!SUPPORTED_SCORE_RULES.includes(g.scoreRule)) why.push(`unsupported scoreRule ${g.scoreRule}`);
    if (!KNOWN_POLICIES.includes(g.normalizationPolicy)) why.push("unknown normalizationPolicy");
    if (!["CJ", "M"].includes(row.subject)) why.push(`unknown subject ${row.subject}`);
    if (!["single_choice", "short_numeric"].includes(row.answerType)) why.push(`unknown answerType ${row.answerType}`);
    if (row.officialCommentary !== null) why.push("officialCommentary must be null (no validated item link)");
    if (row.pedagogicalHelp && row.pedagogicalHelp.status !== HELP_STATUS) why.push("pedagogicalHelp has unexpected status");
    if (!Array.isArray(row.displayMedia) || row.displayMedia.length === 0) why.push("no displayMedia (prompt is an image)");
    for (const d of row.source?.documents ?? []) {
      if (d.sourceStatus !== "verified" || !d.bundlePath) why.push(`document ${d.role} not verified`);
      else if (opts.requireDocuments && !checkFile(d.bundlePath, d.sha256)) why.push(`document ${d.bundlePath} failed check`);
    }
    for (const m of row.displayMedia ?? []) if (!checkFile(m.path, m.sha256)) why.push(`displayMedia ${m.path} failed check`);
    for (const r of regionsOf(row)) if (r.mediaStatus === "included" && r.media && !checkFile(r.media.path, r.media.sha256)) why.push(`region media ${r.media.path} failed check`);
    if (why.length) excluded.push({ id: row.id, reasons: why });
    else items.push(row);
  }
  const fileErrors = errors.length > 0;
  return {
    ok: !fileErrors,
    errors,
    manifestSha256,
    counts: { rows: rows.length, importable: items.length, excluded: excluded.length, manifestApproved: manifest.counts?.approved },
    items,
    excluded,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith("--")) ?? "./corpus";
  const res = verifyCorpus(dir, { full: args.includes("--full"), requireDocuments: args.includes("--documents") || args.includes("--full") });
  const { items, ...report } = res;
  console.log(JSON.stringify({ ...report, importableIds: items.map((i) => i.id) }, null, 2));
  process.exit(res.ok ? 0 : 1);
}
