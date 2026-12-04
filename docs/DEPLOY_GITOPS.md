# Návod pro nasazovacího agenta: CERMATlove do K3s přes GitOps

Tento soubor je zadání pro agenta, který přidá CERMATlove do GitOps repozitáře provozovatele. Repozitář aplikace je `michalmedvecky/cermatlove`. Aplikaci ani její kód neměň. Pokud něco v aplikaci chybí, zapiš to jako otázku pro provozovatele, nesahej na její repo.

## 0. Než začneš, zjisti v GitOps repu
1. Jaký nástroj repo používá (Flux `Kustomization`/`HelmRelease`, nebo Argo CD `Application`) a jakou má adresářovou konvenci pro aplikace. Drž se jí.
2. Jak se v clusteru řeší **secrety** (SOPS, Sealed Secrets, External Secrets…). Plaintext secret do gitu nikdy necommituj.
3. Jaký je **ingress** (v K3s standardně Traefik) a jak se vydávají TLS certifikáty (cert-manager a název ClusterIssueru).
4. Jestli v clusteru už běží sdílený **PostgreSQL** a **S3/MinIO**. Pokud ano, použij je (vlastní databáze a bucket pro CERMATlove). Pokud ne, nasaď je v namespace `cermatlove`.
5. Jakou **doménu** má aplikace mít. Pokud ji nikde nenajdeš, zeptej se provozovatele a do té doby použij zástupnou hodnotu v jednom místě (overlay).

## 1. Image
- Registr: `ghcr.io/michalmedvecky/cermatlove`. CI při každém merge do `main` pushuje dva tagy: plný SHA commitu a `main-<YYYYMMDDHHMMSS>-<sha7>` (čas buildu v UTC, krátké SHA). Tag `latest` se **nevydává**.
- Balíček v GHCR je u soukromého repa soukromý, takže do namespace přidej `imagePullSecret` (token s právem `read:packages`), pokud ho cluster nemá globálně.
- Automatická aktualizace (Flux image automation): `ImagePolicy` s `filterTags.pattern: '^main-(?P<ts>[0-9]{14})-[a-f0-9]{7}$'`, `extract: '$ts'` a `policy.numerical.order: asc`. Import korpusu se automaticky nespouští, zůstává ruční. Bez automatizace připni konkrétní SHA a aktualizuj ho ručně.

## 2. Jeden image, čtyři role (proměnná `ROLE`)
| ROLE | Co dělá | Kde v K8s |
|---|---|---|
| `web` | Next.js server na portu 3000, health `GET /api/health` → `{"ok":true}` | Deployment, 2 repliky |
| `migrate` | aplikuje DB migrace (idempotentní) | init kontejner webu |
| `import` | migrace + import schváleného korpusu do DB a médií do S3 (idempotentní podle SHA manifestu) | Job, spouštět ručně po novém korpusu |
| `verify` | jen ověří korpus (SHA, schválení), nic nezapisuje | volitelný Job před importem |

Výchozí manifesty jsou v repu aplikace v `deploy/k8s/base` (namespace, `web.yaml` s init kontejnerem `migrate`, `job-corpus-import.yaml`, `secret.example.yaml`). Můžeš je referencovat jako vzdálenou kustomize bázi s `?ref=<SHA>`, nebo je zkopírovat do GitOps repa a udržovat tam. Zvol to, co odpovídá konvenci repa. V obou případech přepiš image na konkrétní tag v overlay.

## 3. Konfigurace (Secret `cermatlove-env`)
Všechno níže čte web i import job přes `envFrom`. Ulož to tím mechanismem secretů, který cluster používá.

| Klíč | Povinné | Poznámka |
|---|---|---|
| `DATABASE_URL` | ano | `postgres://user:pass@host:5432/cermatlove` |
| `RECOVERY_PEPPER` | ano | dlouhý náhodný řetězec (např. `openssl rand -base64 48`). **Bez něj produkce odmítá registraci.** Po spuštění ho neměň, jinak přestanou platit všechny záchranné kódy žáků. |
| `PUBLIC_BASE_URL` | ano | `https://<doména>`; musí začínat `https://`, jinak cookie nebude `Secure` |
| `S3_ENDPOINT` | ano | např. `http://minio.cermatlove.svc:9000` |
| `S3_BUCKET` | ano | např. `cermatlove`. **Bucket musí existovat předem**, import ho nezakládá. |
| `S3_ACCESS_KEY`, `S3_SECRET_KEY` | ano | účet s právem čtení a zápisu do bucketu |
| `S3_REGION` | ne | výchozí `us-east-1` (MinIO je to jedno) |
| `LLM_API_KEY` | pro tutor a fotky | OpenAI API klíč (dodá provozovatel). Bez něj aplikace běží, jen se skryje AI tutor a „Spočítám na papír“. |
| `LLM_PROVIDER` | ne | `openai` (výchozí, když je klíč) |
| `LLM_MODEL_VISION`, `LLM_MODEL_TUTOR` | ne | výchozí `gpt-5.4-mini` (čtení fotek) a `gpt-5.5` (tutor) |
| `TUTOR_DAILY_LIMIT` | ne | zpráv tutorovi na žáka za 24 h, výchozí 40 |
| `PHOTO_RETENTION_HOURS` | ne | po kolika hodinách se mažou fotky řešení, výchozí 24 |

Fotky řešení se ukládají do stejného bucketu pod `uploads/` a mažou se po `PHOTO_RETENTION_HOURS`. Pod webu potřebuje odchozí HTTPS na `api.openai.com`, pokud cluster egress omezuje. Ingress musí pustit upload do 12 MB (Traefik standardně ano).

`MEDIA_DIR` v produkci **nenastavuj**. Je jen pro lokální vývoj a měl by přednost před S3.

## 4. Co v bázi chybí a musíš doplnit v GitOps repu
1. **Ingress** pro Service `web` (port 80 → 3000) s TLS na zvolené doméně.
2. **PostgreSQL 16** (pokud není sdílený): StatefulSet nebo operátor, který repo už používá, s PVC a zálohou. Databáze `cermatlove`.
3. **MinIO / S3** (pokud není sdílené) + založení bucketu (např. Job s `mc mb --ignore-existing`).
4. **PVC `cermatlove-corpus`** (ReadOnlyMany nebo ReadWriteOnce, cca 1 GiB) pro soukromý korpus, ze kterého čte import Job.
5. `imagePullSecret` (viz bod 1).
6. Volitelně: `PodDisruptionBudget` pro web (minAvailable 1) a `HorizontalPodAutoscaler` není potřeba.

## 5. Korpus (soukromá data, nikdy do gitu)
Korpus (`approved.jsonl`, `manifest.json`, `media/`, `sources/`…) leží u provozovatele mimo git. Postup po prvním nasazení:
1. Nahraj obsah korpusu na PVC `cermatlove-corpus` (např. dočasný pod s PVC + `kubectl cp`, nebo `rsync`). Struktura adresářů musí zůstat stejná, kořen = adresář s `manifest.json`.
2. Volitelně spusť Job s `ROLE=verify`. Musí skončit exit kódem 0 a v logu `"ok": true`, `"importable": 130`.
3. Spusť Job `corpus-import` (`ROLE=import`). Výstup obsahuje `"imported": 130`. Druhé spuštění vrátí `"skipped": "snapshot already imported"`, což je v pořádku.

4. Textové přepisy zadání: soubor `transcripts.jsonl` leží v kořeni korpusu vedle `approved.jsonl` (formát `cermatlove-md-v1`). Import ho načte automaticky a synchronizuje tabulku `media_transcripts`, a to i když je snapshot už naimportovaný. Appka ukazuje text jen u řádků se stavem `auto_checked` (shoda s textovou vrstvou PDF ≥ 0,97). Bez souboru se zadání zobrazují jako obrázky.

Import Job nepatří do průběžné synchronizace (Argo/Flux by ho jinak pouštěly znovu nebo hlásily drift). Dej ho do samostatné cesty, která se aplikuje ručně, nebo použij `generateName` / suspendovaný CronJob, podle konvence repa.

## 6. Bezpečnost
- Kontejnery běží jako non-root (UID 1000 v manifestech, image používá uživatele `node`). Nepřidávej privilegia.
- Secret hodnoty nikdy nevypisuj do logů, PR ani commit message.
- Web nepotřebuje přístup ke korpusu, jen k DB a S3. PVC s korpusem připoj jen import Jobu.

## 7. Ověření po nasazení
1. `kubectl -n cermatlove rollout status deploy/web` je úspěšný, init kontejner `migrate` skončil `migrations applied`.
2. `curl https://<doména>/api/health` vrátí `{"ok":true}`.
3. Po importu: otevři doménu v prohlížeči na mobilu, projdi onboarding, objeví se záchranný kód a úloha s obrázkem zadání. Obrázky se servírují z `/media/...` (čte je web z S3). Když se nenačítají, zkontroluj `S3_*` a jestli import nahrál objekty pod `corpus/media/...`.
4. Výsledek nahlas provozovateli: doménu, tag image, kde jsou secrety, jak spustit import znovu.
