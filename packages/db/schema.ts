// Drizzle schema — odpovídá docs/DATA_MODEL.md a polím korpusu (schema.json v1).
// AGENTS.md pravidlo 2: oficiální klíč (item_grading), pedagogická pomoc (item_help)
// a oficiální komentované PDF (official_commentary) jsou tři oddělené tabulky.
import { pgTable, text, uuid, integer, boolean, jsonb, timestamp, date, real, primaryKey, pgEnum, index } from "drizzle-orm/pg-core";

export const subject = pgEnum("subject", ["CJ", "M"]);
export const answerType = pgEnum("answer_type", ["single_choice", "short_numeric"]);

export const corpusSnapshots = pgTable("corpus_snapshots", {
  id: uuid("id").primaryKey().defaultRandom(),
  manifestSha256: text("manifest_sha256").notNull().unique(),
  importedAt: timestamp("imported_at", { withTimezone: true }).defaultNow().notNull(),
  counts: jsonb("counts").notNull(),
  excluded: jsonb("excluded").notNull().default([]),
});

/** Jen řádky approved.jsonl se status=approved && autoGradable=true, které prošly corpus:verify. */
export const items = pgTable("items", {
  id: text("id").primaryKey(), // např. "cermat:M9A_2025_regular:16.1"
  snapshotId: uuid("snapshot_id").references(() => corpusSnapshots.id).notNull(),
  subject: subject("subject").notNull(),
  examId: text("exam_id").notNull(),
  year: integer("year").notNull(),
  term: text("term").notNull(), // regular | replacement | illustrative
  variant: text("variant"),
  itemNumber: text("item_number").notNull(),
  parentNumber: text("parent_number"),
  skillId: text("skill_id").notNull(), // kategorie, např. "m.number.percentages"
  nodeId: text("node_id").notNull(), // nadkategorie, např. "m.number"
  difficulty: integer("difficulty"),
  answerType: answerType("answer_type").notNull(),
  prompt: text("prompt").notNull(),
  options: jsonb("options"), // [{id,label}] u single_choice
  answerUnit: text("answer_unit"), // zobrazovaná jednotka u short_numeric (ne klíč)
  stimulusIds: jsonb("stimulus_ids"),
  subitems: jsonb("subitems").notNull().default([]),
  displayMedia: jsonb("display_media").notNull(), // [{role,order,path,sha256}] — přesné pořadí
  maxPoints: real("max_points").notNull(),
  active: boolean("active").notNull().default(true),
}, (t) => ({ bySkill: index("items_skill_idx").on(t.skillId), byExam: index("items_exam_idx").on(t.examId) }));

/** Oficiální klíč a bodování. Čte jen server, nikdy se neposílá klientovi před odevzdáním. */
export const itemGrading = pgTable("item_grading", {
  itemId: text("item_id").primaryKey().references(() => items.id),
  scoreRule: text("score_rule").notNull(),
  canonicalAnswer: text("canonical_answer"),
  acceptedInputs: jsonb("accepted_inputs"),
  answerUnit: text("answer_unit"),
  answerFormat: text("answer_format"),
  normalizationPolicy: text("normalization_policy").notNull(),
  itemMaxPoints: real("item_max_points").notNull(),
  parentMaxPoints: real("parent_max_points"),
  partScoring: jsonb("part_scoring"), // interní validační data (obsahuje i výpočty recenzenta) — nikdy do UI ani do tutora
  groupScoreMapping: jsonb("group_score_mapping"),
  review: jsonb("review").notNull(),
  sourceDocuments: jsonb("source_documents").notNull(),
  evidence: jsonb("evidence").notNull(),
});

/** Odděleně kontrolovaná aplikační pomoc (approved.pedagogicalHelp). Není oficiální řešení. */
export const itemHelp = pgTable("item_help", {
  itemId: text("item_id").primaryKey().references(() => items.id),
  hint: text("hint"),
  explanation: text("explanation"),
  status: text("status").notNull(), // separately_reviewed_not_official_solution
});

/** Oficiální dokumenty ze sources.jsonl (vč. worked_solution). itemId jen při ověřené vazbě — v snapshotu v1 žádná. */
export const officialCommentary = pgTable("official_commentary", {
  id: text("id").primaryKey(), // sources.jsonl id
  documentType: text("document_type").notNull(),
  sourceUrl: text("source_url").notNull(),
  sha256: text("sha256").notNull(),
  examYear: integer("exam_year"),
  term: text("term"),
  subject: text("subject"),
  itemId: text("item_id").references(() => items.id),
});

export const mediaAssets = pgTable("media_assets", {
  path: text("path").primaryKey(), // media/xx/<sha>.png
  sha256: text("sha256").notNull(),
  storageKey: text("storage_key").notNull(),
});

/**
 * Textové přepisy obrázků zadání (transcripts.jsonl vedle korpusu), klíčované SHA obrázku.
 * Do UI jdou jen řádky se status=auto_checked (prošly automatickou kontrolou proti textové vrstvě PDF).
 * Obsahují jen zadání a výchozí texty, nikdy klíč.
 */
export const mediaTranscripts = pgTable("media_transcripts", {
  sha256: text("sha256").primaryKey(),
  format: text("format").notNull(), // cermatlove-md-v1
  markdown: text("markdown").notNull(),
  status: text("status").notNull(), // auto_checked | check_failed
  check: jsonb("check").notNull(), // {method, precision, recall, threshold}
  importedAt: timestamp("imported_at", { withTimezone: true }).defaultNow().notNull(),
});

export const itemFlags = pgTable("item_flags", {
  id: uuid("id").primaryKey().defaultRandom(),
  itemId: text("item_id").references(() => items.id).notNull(),
  source: text("source").notNull(), // tutor | student
  reason: text("reason").notNull(),
  status: text("status").notNull().default("open"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ---- Žák a progres -------------------------------------------------------

export const students = pgTable("students", {
  id: uuid("id").primaryKey().defaultRandom(),
  deviceTokenHash: text("device_token_hash").notNull().unique(),
  recoveryHash: text("recovery_hash").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  nickname: text("nickname"),
  examDate: date("exam_date"),
  targetPoints: integer("target_points"),
  dailyGoal: integer("daily_goal").notNull().default(3),
  cringeLevel: integer("cringe_level").notNull().default(1),
  timezone: text("timezone").notNull().default("Europe/Prague"),
  onboardedAt: timestamp("onboarded_at", { withTimezone: true }),
});

export const attempts = pgTable("attempts", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => students.id).notNull(),
  itemId: text("item_id").references(() => items.id).notNull(),
  snapshotId: uuid("snapshot_id").references(() => corpusSnapshots.id).notNull(),
  mode: text("mode").notNull(), // practice | mix | simulation
  answerRaw: text("answer_raw").notNull(),
  answerSource: text("answer_source").notNull(), // typed | photo
  extracted: jsonb("extracted"),
  isCorrect: boolean("is_correct").notNull(),
  points: real("points").notNull(),
  maxPoints: real("max_points").notNull(),
  timeSpentMs: integer("time_spent_ms").notNull(),
  helpUsed: text("help_used").notNull().default("none"), // none | hint | explanation | tutor
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({ byStudent: index("attempts_student_idx").on(t.studentId, t.createdAt) }));

export const mastery = pgTable("mastery", {
  studentId: uuid("student_id").references(() => students.id).notNull(),
  skillId: text("skill_id").notNull(),
  rating: real("rating").notNull().default(1000),
  nAttempts: integer("n_attempts").notNull().default(0),
  level: integer("level").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({ pk: primaryKey({ columns: [t.studentId, t.skillId] }) }));

export const dailyActivity = pgTable("daily_activity", {
  studentId: uuid("student_id").references(() => students.id).notNull(),
  date: date("date").notNull(),
  itemsDone: integer("items_done").notNull().default(0),
  xp: integer("xp").notNull().default(0),
  goalMet: boolean("goal_met").notNull().default(false),
  freezeUsed: boolean("freeze_used").notNull().default(false),
}, (t) => ({ pk: primaryKey({ columns: [t.studentId, t.date] }) }));

export const streaks = pgTable("streaks", {
  studentId: uuid("student_id").primaryKey().references(() => students.id),
  current: integer("current").notNull().default(0),
  longest: integer("longest").notNull().default(0),
  freezesAvailable: integer("freezes_available").notNull().default(1),
  lastGoalDate: date("last_goal_date"),
});

// ---- M2: fotka z papíru -----------------------------------------------

/** Relace focení: desktop ukáže QR s tokenem, mobil nahraje fotku. Fotka se maže po PHOTO_RETENTION_HOURS. */
export const photoUploads = pgTable("photo_uploads", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => students.id).notNull(),
  itemId: text("item_id").references(() => items.id).notNull(),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  status: text("status").notNull().default("waiting"), // waiting | processing | done | failed
  storageKey: text("storage_key"),
  result: jsonb("result"), // {finalAnswer, confidence, steps[], unreadable}
  error: text("error"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  deletedAt: timestamp("deleted_at", { withTimezone: true }),
}, (t) => ({ byStudent: index("photo_uploads_student_idx").on(t.studentId, t.createdAt) }));

// ---- M2: AI tutor ------------------------------------------------------

export const tutorSessions = pgTable("tutor_sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  studentId: uuid("student_id").references(() => students.id).notNull(),
  itemId: text("item_id").references(() => items.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({ byStudentItem: index("tutor_sessions_student_item_idx").on(t.studentId, t.itemId) }));

export const tutorMessages = pgTable("tutor_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  sessionId: uuid("session_id").references(() => tutorSessions.id).notNull(),
  role: text("role").notNull(), // user | assistant
  content: text("content").notNull(),
  /** Spotřeba tokenů u odpovědí tutora (náklady). */
  inputTokens: integer("input_tokens"),
  outputTokens: integer("output_tokens"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => ({ bySession: index("tutor_messages_session_idx").on(t.sessionId, t.createdAt) }));

// ---- M2: rodič ---------------------------------------------------------

export const parents = pgTable("parents", {
  id: uuid("id").primaryKey().defaultRandom(),
  deviceTokenHash: text("device_token_hash").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

/** Jednorázový 6znakový kód, který žák ukáže rodiči. Platí 24 h. */
export const pairingCodes = pgTable("pairing_codes", {
  codeHash: text("code_hash").primaryKey(),
  studentId: uuid("student_id").references(() => students.id).notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const parentLinks = pgTable("parent_links", {
  parentId: uuid("parent_id").references(() => parents.id).notNull(),
  studentId: uuid("student_id").references(() => students.id).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
}, (t) => ({ pk: primaryKey({ columns: [t.parentId, t.studentId] }) }));

// simulations, score_estimates — přidají další milníky (viz docs/DATA_MODEL.md).
