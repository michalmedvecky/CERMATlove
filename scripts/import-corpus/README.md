# import-corpus

`verify` — nic nezapisuje: kontrola SHA-256 proti `manifest.json`, filtr `status=="approved" && autoGradable===true`, existence a SHA všech `media.path`/`displayMedia.path`, vyřazení zdrojů s `path=null` / `sourceStatus=unavailable_or_changed`. Vypíše počty (očekáváno 130 schválených).

`import` — po úspěšném `verify`: transakce, nový `corpus_snapshots`, upsert obsahu, média do MinIO. Viz `.claude/agents/corpus-importer.md`.

Korpus leží v `./corpus/` (v `.gitignore`), v clusteru na PVC / v MinIO bucketu `cermatlove-corpus`.
