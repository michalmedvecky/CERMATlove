// corpus:import — po úspěšném verify zapíše schválené úlohy do Postgresu a média do úložiště.
// Pravidla: AGENTS.md 1–2, .claude/agents/corpus-importer.md.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { eq, notInArray, sql } from "drizzle-orm";
import { assertGradable } from "@cermatlove/grading";
import { connect, schema, type Db } from "@cermatlove/db";
import { verifyCorpus } from "./verify.mjs";
import { mediaStoreFromEnv, type MediaStore } from "./media-store";

export interface ImportOptions { media: MediaStore | null; skipMedia?: boolean }

export function toRows(row: any, snapshotId: string) {
  const g: any = row.grading;
  const key = row.grading;
  assertGradable(key); // druhá pojistka vedle verify; neznámé pravidlo = výjimka a rollback
  const item: typeof schema.items.$inferInsert = {
    id: row.id,
    snapshotId,
    subject: row.subject,
    examId: row.source.examId,
    year: row.source.year,
    term: row.source.term,
    variant: row.source.variant,
    itemNumber: row.source.itemNumber,
    parentNumber: row.source.parentNumber,
    skillId: row.skillId,
    nodeId: row.nodeId,
    difficulty: row.difficulty ?? null,
    answerType: row.answerType,
    prompt: row.question.prompt,
    options: row.question.options,
    answerUnit: g.answerUnit,
    stimulusIds: row.question.stimulusIds,
    subitems: row.question.subitems ?? [],
    displayMedia: [...row.displayMedia].sort((a: any, b: any) => a.order - b.order),
    maxPoints: g.itemMaxPoints,
    active: true,
  };
  const grading: typeof schema.itemGrading.$inferInsert = {
    itemId: row.id,
    scoreRule: g.scoreRule,
    canonicalAnswer: g.canonicalAnswer,
    acceptedInputs: g.acceptedInputs,
    answerUnit: g.answerUnit,
    answerFormat: g.answerFormat,
    normalizationPolicy: g.normalizationPolicy,
    itemMaxPoints: g.itemMaxPoints,
    parentMaxPoints: g.parentMaxPoints,
    partScoring: g.partScoring,
    groupScoreMapping: g.groupScoreMapping,
    review: row.review,
    sourceDocuments: row.source.documents,
    evidence: row.evidence,
  };
  const help: typeof schema.itemHelp.$inferInsert | null = row.pedagogicalHelp
    ? { itemId: row.id, hint: row.pedagogicalHelp.hint ?? null, explanation: row.pedagogicalHelp.explanation ?? null, status: row.pedagogicalHelp.status }
    : null;
  return { item, grading, help };
}

export async function importCorpus(db: Db, dir: string, opts: ImportOptions) {
  dir = resolve(dir);
  const v = verifyCorpus(dir);
  if (!v.ok) throw new Error(`corpus:verify failed:\n${v.errors.slice(0, 20).join("\n")}`);
  if (!opts.skipMedia && !opts.media) throw new Error("No media store: set MEDIA_DIR or S3_BUCKET, or pass --skip-media");

  const existing = await db.select().from(schema.corpusSnapshots).where(eq(schema.corpusSnapshots.manifestSha256, v.manifestSha256!));
  if (existing.length) return { snapshotId: existing[0]!.id, imported: 0, skipped: "snapshot already imported" };

  const sources = readFileSync(join(dir, "sources.jsonl"), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));

  // Média nejdřív (mimo transakci, idempotentní podle SHA v klíči).
  const media = new Map<string, string>();
  for (const it of v.items) for (const m of it.displayMedia) media.set(m.path, m.sha256);
  const mediaRows: (typeof schema.mediaAssets.$inferInsert)[] = [];
  for (const [path, sha256] of media) {
    const key = `corpus/${path}`;
    if (!opts.skipMedia) await opts.media!.put(join(dir, path), key, "image/png");
    mediaRows.push({ path, sha256, storageKey: key });
  }

  return db.transaction(async (tx) => {
    const [snap] = await tx.insert(schema.corpusSnapshots).values({ manifestSha256: v.manifestSha256!, counts: v.counts!, excluded: v.excluded }).returning();
    const snapshotId = snap!.id;
    const ids: string[] = [];
    for (const row of v.items) {
      const { item, grading, help } = toRows(row, snapshotId);
      ids.push(item.id);
      await tx.insert(schema.items).values(item).onConflictDoUpdate({ target: schema.items.id, set: { ...item } });
      await tx.insert(schema.itemGrading).values(grading).onConflictDoUpdate({ target: schema.itemGrading.itemId, set: { ...grading } });
      if (help) await tx.insert(schema.itemHelp).values(help).onConflictDoUpdate({ target: schema.itemHelp.itemId, set: { ...help } });
      else await tx.delete(schema.itemHelp).where(eq(schema.itemHelp.itemId, item.id));
    }
    // Úlohy, které v novém snapshotu chybí, se deaktivují (historie pokusů zůstává).
    if (ids.length) await tx.update(schema.items).set({ active: false }).where(notInArray(schema.items.id, ids));
    for (const m of mediaRows) await tx.insert(schema.mediaAssets).values(m).onConflictDoNothing();
    // Oficiální dokumenty: evidence zdroje, bez vazby na úlohu (officialCommentaryStatus=no_item_level_link_validated).
    for (const s of sources) {
      if (s.sourceStatus !== "verified" || !s.url || !s.sha256) continue;
      const doc = { id: s.id, documentType: s.documentType, sourceUrl: s.url, sha256: s.sha256, examYear: s.year ?? null, term: s.term ?? null, subject: s.subject ?? null, itemId: null };
      await tx.insert(schema.officialCommentary).values(doc).onConflictDoUpdate({ target: schema.officialCommentary.id, set: doc });
    }
    const [{ n }] = (await tx.execute(sql`select count(*)::int as n from items where active`)) as any;
    return { snapshotId, imported: ids.length, activeItems: n, media: mediaRows.length, excluded: v.excluded.length };
  });
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop()!)) {
  const args = process.argv.slice(2);
  const dir = args.find((a) => !a.startsWith("--")) ?? "./corpus";
  const { db, close } = connect();
  importCorpus(db, dir, { media: mediaStoreFromEnv(), skipMedia: args.includes("--skip-media") })
    .then((r) => console.log(JSON.stringify(r, null, 2)))
    .catch((e) => { console.error(e.message); process.exitCode = 1; })
    .finally(close);
}
