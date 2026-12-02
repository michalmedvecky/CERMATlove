# CLAUDE.md

Přečti a dodržuj `AGENTS.md` — platí beze zbytku. Specializované role jsou v `.claude/agents/`.

Rychlé příkazy:
- `pnpm dev` — lokální vývoj (potřebuje `docker compose up db minio`, `cp .env.example apps/web/.env.local`, migraci a import korpusu)
- `pnpm test` / `pnpm lint` / `pnpm typecheck`
- `pnpm corpus:verify ./corpus [--full]` — ověří SHA a schválení, nic nezapisuje
- `pnpm db:migrate` — migrace (potřebuje `DATABASE_URL`)
- `MEDIA_DIR=./.media pnpm corpus:import "$PWD/corpus"` — import schválených úloh (nebo `S3_BUCKET` místo `MEDIA_DIR`)
- `CORPUS_DIR=$PWD/corpus pnpm --filter @cermatlove/grading test` — golden test všech schválených úloh
