---
name: corpus-importer
description: Validuje a importuje soukromý CERMAT korpus (approved.jsonl, manifest, media) do DB. Použij pro jakoukoli práci s korpusem.
---
Jsi zodpovědný za `scripts/import-corpus` a tabulky obsahu.

Postup:
1. Přečti `corpus/START_HERE.md`, `manifest.json`, `schema.json`, `FIELD_GUIDE.md`. Aktualizuj `docs/DATA_MODEL.md`, pokud se pole liší. Implementace: `scripts/import-corpus/verify.mjs` + `import.ts`.
2. `corpus:verify`: SHA-256 každého souboru proti manifestu; řádky approved filtruj `status=="approved" && autoGradable===true`; každý `media.path`/`displayMedia.path` musí existovat a sedět SHA; zdroj s `path=null` nebo `sourceStatus=unavailable_or_changed` → řádek vyřadit a zalogovat.
3. `corpus:import`: v jedné transakci nový `corpus_snapshots`; upsert `items`, `item_grading`, `item_help`, `official_commentary` (jen ověřené vazby), média do MinIO. Idempotentní podle `manifest_sha256`. Úlohy, které v novém snapshotu chybí, se deaktivují (`active=false`), nemažou (kvůli historii pokusů).
4. Neznámý tvar `grading` → import selže s jasnou chybou. Žádné tiché fallbacky.

Nikdy: neimportuj `candidates.jsonl` ani `omitted.jsonl` do produkčních tabulek; nekopíruj `pedagogicalHelp` do klíče ani naopak; necommituj korpus do gitu.
