#!/bin/sh
set -e
case "${ROLE:-}" in
  web)     exec node /app/web/apps/web/server.js ;;
  migrate) exec pnpm db:migrate ;;
  import)  pnpm db:migrate && exec pnpm --filter @cermatlove/import-corpus exec tsx import.ts "${CORPUS_DIR:-/corpus}" ;;
  verify)  exec node scripts/import-corpus/verify.mjs --full "${CORPUS_DIR:-/corpus}" ;;
  *) echo "Unknown ROLE='${ROLE}'. Use web | migrate | import | verify." >&2; exit 2 ;;
esac
