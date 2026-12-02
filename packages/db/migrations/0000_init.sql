CREATE TYPE "public"."answer_type" AS ENUM('single_choice', 'short_numeric');--> statement-breakpoint
CREATE TYPE "public"."subject" AS ENUM('CJ', 'M');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "attempts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"item_id" text NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"mode" text NOT NULL,
	"answer_raw" text NOT NULL,
	"answer_source" text NOT NULL,
	"extracted" jsonb,
	"is_correct" boolean NOT NULL,
	"points" real NOT NULL,
	"max_points" real NOT NULL,
	"time_spent_ms" integer NOT NULL,
	"help_used" text DEFAULT 'none' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "corpus_snapshots" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"manifest_sha256" text NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL,
	"counts" jsonb NOT NULL,
	"excluded" jsonb DEFAULT '[]'::jsonb NOT NULL,
	CONSTRAINT "corpus_snapshots_manifest_sha256_unique" UNIQUE("manifest_sha256")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "daily_activity" (
	"student_id" uuid NOT NULL,
	"date" date NOT NULL,
	"items_done" integer DEFAULT 0 NOT NULL,
	"xp" integer DEFAULT 0 NOT NULL,
	"goal_met" boolean DEFAULT false NOT NULL,
	"freeze_used" boolean DEFAULT false NOT NULL,
	CONSTRAINT "daily_activity_student_id_date_pk" PRIMARY KEY("student_id","date")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "item_flags" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"item_id" text NOT NULL,
	"source" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "item_grading" (
	"item_id" text PRIMARY KEY NOT NULL,
	"score_rule" text NOT NULL,
	"canonical_answer" text,
	"accepted_inputs" jsonb,
	"answer_unit" text,
	"answer_format" text,
	"normalization_policy" text NOT NULL,
	"item_max_points" real NOT NULL,
	"parent_max_points" real,
	"part_scoring" jsonb,
	"group_score_mapping" jsonb,
	"review" jsonb NOT NULL,
	"source_documents" jsonb NOT NULL,
	"evidence" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "item_help" (
	"item_id" text PRIMARY KEY NOT NULL,
	"hint" text,
	"explanation" text,
	"status" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "items" (
	"id" text PRIMARY KEY NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"subject" "subject" NOT NULL,
	"exam_id" text NOT NULL,
	"year" integer NOT NULL,
	"term" text NOT NULL,
	"variant" text,
	"item_number" text NOT NULL,
	"parent_number" text,
	"skill_id" text NOT NULL,
	"node_id" text NOT NULL,
	"difficulty" integer,
	"answer_type" "answer_type" NOT NULL,
	"prompt" text NOT NULL,
	"options" jsonb,
	"answer_unit" text,
	"stimulus_ids" jsonb,
	"subitems" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"display_media" jsonb NOT NULL,
	"max_points" real NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "mastery" (
	"student_id" uuid NOT NULL,
	"skill_id" text NOT NULL,
	"rating" real DEFAULT 1000 NOT NULL,
	"n_attempts" integer DEFAULT 0 NOT NULL,
	"level" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "mastery_student_id_skill_id_pk" PRIMARY KEY("student_id","skill_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "media_assets" (
	"path" text PRIMARY KEY NOT NULL,
	"sha256" text NOT NULL,
	"storage_key" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "official_commentary" (
	"id" text PRIMARY KEY NOT NULL,
	"document_type" text NOT NULL,
	"source_url" text NOT NULL,
	"sha256" text NOT NULL,
	"exam_year" integer,
	"term" text,
	"subject" text,
	"item_id" text
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "students" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"device_token_hash" text NOT NULL,
	"recovery_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"nickname" text,
	"exam_date" date,
	"target_points" integer,
	"daily_goal" integer DEFAULT 3 NOT NULL,
	"cringe_level" integer DEFAULT 1 NOT NULL,
	"timezone" text DEFAULT 'Europe/Prague' NOT NULL,
	CONSTRAINT "students_device_token_hash_unique" UNIQUE("device_token_hash")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "attempts" ADD CONSTRAINT "attempts_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "attempts" ADD CONSTRAINT "attempts_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "attempts" ADD CONSTRAINT "attempts_snapshot_id_corpus_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."corpus_snapshots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "daily_activity" ADD CONSTRAINT "daily_activity_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "item_flags" ADD CONSTRAINT "item_flags_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "item_grading" ADD CONSTRAINT "item_grading_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "item_help" ADD CONSTRAINT "item_help_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "items" ADD CONSTRAINT "items_snapshot_id_corpus_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."corpus_snapshots"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "mastery" ADD CONSTRAINT "mastery_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "official_commentary" ADD CONSTRAINT "official_commentary_item_id_items_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."items"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attempts_student_idx" ON "attempts" USING btree ("student_id","created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "items_skill_idx" ON "items" USING btree ("skill_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "items_exam_idx" ON "items" USING btree ("exam_id");