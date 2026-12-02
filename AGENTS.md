# AGENTS.md — pravidla pro všechny agenty na CERMATlove

Tento soubor čte každý agent (Claude Code, Codex, Cursor…) před jakoukoli prací. `CLAUDE.md` na něj odkazuje.

## Co stavíme
Webová PWA pro málo motivované deváťáky (generace alfa), která je provede přípravou na CERMAT testy z matematiky a češtiny. Produktové zadání: `docs/PRODUCT.md`. Architektura: `docs/ARCHITECTURE.md`. Datový model: `docs/DATA_MODEL.md`. Grafika a jazyk: `docs/BRAND.md`. Strategie 60 minut: `docs/STRATEGY_60.md`. Roadmapa: `docs/ROADMAP.md`.

## Nepřekročitelná pravidla (porušení = PR se nemerguje)

1. **Známkuje se jen ze schválených úloh.** Do produkční tabulky `items` se importují pouze řádky z `approved.jsonl`, které mají `status == "approved"` a `autoGradable == true` a jejichž SHA-256 souborů sedí s `manifest.json`. `candidates.jsonl` se do produkce **nikdy** neimportuje a nikdy se podle něj nehodnotí. Totéž platí pro samotné parserové `answer.normalized` a pro text nápovědy.
2. **Oficiální klíč ≠ pedagogická pomoc ≠ oficiální komentované PDF.** `item_grading.part_scoring` jsou interní poznámky recenzenta (obsahují i řešení jiných podúloh): nikdy do UI, API pro klienta ani promptu tutora. Tři oddělené věci, tři oddělená pole/tabulky (`item_grading`, `item_help`, `official_commentary`). Nikdy je nesléváme, nikdy z jedné neodvozujeme druhou. UI vždy označí, co je oficiální a co je „pomoc od CERMATlove / od AI“.
3. **LLM nikdy nerozhoduje o správnosti.** LLM smí z fotky *vyčíst* odpověď (strukturovaný výstup), ale porovnání s klíčem dělá deterministický kód. Když si LLM není jistý, žák odpověď potvrdí/opraví ručně.
4. **Tutor nesmí odporovat oficiálnímu klíči.** Když si tutor myslí, že klíč je špatně, nezmění hodnocení, jen vytvoří záznam `item_flag` pro lidskou revizi.
5. **Žádná osobní data dítěte.** Žádné jméno, e-mail ani fingerprinting zařízení. Identita = náhodný serverem vydaný token. U fotek mažeme EXIF a po zpracování je po `PHOTO_RETENTION_HOURS` mažeme. Do LLM neposíláme nic, co identifikuje žáka.
6. **Žádné časové limity v tréninku.** Časomíra existuje jen v dobrovolném režimu „Ostrá simulace“ (modul Strategie 60). V tréninku se čas měří tiše a používá se jen pro zpětnou vazbu ke strategii.
7. **Tajemství nepatří do repa.** API klíče jen přes K8s Secret / `.env.local` (v `.gitignore`).
8. **Korpus je soukromý.** `corpus/` je v `.gitignore`. PDF, výřezy a JSONL se do veřejného gitu necommitují; do obrazu/clusteru se dostávají přes importní job a objektové úložiště (viz `docs/ARCHITECTURE.md`).

## Stack (neměnit bez ADR v `docs/adr/`)
- TypeScript všude, pnpm workspaces.
- `apps/web`: Next.js (App Router) jako PWA — žákovská appka, rodičovský dashboard, stránka pro mobilní upload fotky, API routes.
- `packages/db`: PostgreSQL + Drizzle ORM, migrace v gitu.
- `packages/grading`: čistě deterministické porovnání odpovědí (bez sítě, 100% pokryté testy).
- `packages/llm`: jediné místo, které volá externí LLM (vision extrakce + tutor). Provider a model z env (`LLM_PROVIDER`, `LLM_MODEL_VISION`, `LLM_MODEL_TUTOR`).
- `scripts/import-corpus`: `verify.mjs` (bez závislostí, ověří SHA a schválení) + `import.ts` (Postgres + média).
- Deploy: kontejner → K3s (manifesty v `deploy/k8s`), Postgres v clusteru, S3-kompatibilní úložiště (MinIO) pro média a fotky.

## Jak pracovat
- Malé PR, jedna věc. Každá změna doménové logiky má test.
- Před PR: `pnpm lint && pnpm typecheck && pnpm test`.
- Texty pro žáky piš podle `docs/BRAND.md` (tón, slovník, co nikdy neříkat). Všechny UI texty jdou přes `apps/web/src/copy/cs.ts`, ne natvrdo v komponentách.
- Mobil první: navrhuj na 375 px šířky, pak desktop.
- Přístupnost: kontrast AA, ovládání bez myši, `prefers-reduced-motion` vypne konfety.
- Když narazíš na nejasnost v zadání, zapiš otázku do `docs/OPEN_QUESTIONS.md` a pokračuj nejpravděpodobnějším výkladem.

## Role agentů
Viz `.claude/agents/`. Krátce:
- `corpus-importer` — validace a import korpusu, nikdy nesahá na UI.
- `grading-engine` — `packages/grading`, typy odpovědí, testy.
- `tutor-llm` — prompty, vision extrakce, guardraily, evaly.
- `frontend-ux` — žákovská appka, gamifikace, copy.
- `parent-dashboard` — rodičovská část.
- `deploy-k3s` — Dockerfile, manifesty, CI; nasazení řeší externí nasazovací agent.
