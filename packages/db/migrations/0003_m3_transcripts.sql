CREATE TABLE IF NOT EXISTS "media_transcripts" (
	"sha256" text PRIMARY KEY NOT NULL,
	"format" text NOT NULL,
	"markdown" text NOT NULL,
	"status" text NOT NULL,
	"check" jsonb NOT NULL,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL
);
