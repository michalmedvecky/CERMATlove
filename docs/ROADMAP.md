# Roadmapa

## M0 — Základ (1 týden)
- Monorepo, CI (lint, typecheck, test, build image), Dockerfile, K3s manifesty, Postgres + MinIO.
- `corpus:verify` a `corpus:import` (jen approved & autoGradable, SHA kontrola, idempotentní, verze snapshotu).
- Seed: 130 schválených úloh.

## M1 — Hratelné MVP ✅ (PR #2)
AI tutor se přesunul do M2 spolu s foto uploadem (oba potřebují LLM klíč a evaly).
- Onboarding (deadline, denní cíl, záchranný kód), anonymní identita.
- Zobrazení úlohy (text, společný podklad, obrázky v pořadí `displayMedia`), typované odpovědi, deterministické hodnocení.
- Řada, XP, denní cíl, mapa kategorií, „dnešní mix“.
- „Vysvětli mi“ vrstva 1 (schválená pomoc) + AI tutor v základu.

## M2 — Foto, AI tutor a rodič ✅ (kód hotový, čeká na OpenAI klíč)
- QR upload (`/u/<token>`), EXIF pryč, vision extrakce přes OpenAI, potvrzení nejisté odpovědi.
- AI tutor „Vysvětli mi“ (sokraticky, pojistky proti prozrazení, krize → Linka bezpečí, `flag_item`, limit 40 zpráv/den).
- Párování rodiče 6znakovým kódem, `/rodic` s agregacemi pro víc dětí, odpojení z obou stran.
- Otevřené: evaly tutora proti skutečnému modelu (`pnpm --filter @cermatlove/llm eval`) po dodání klíče.

## M3 — Strategie 60 (1–2 týdny)
- Lekce, ostrá simulace, rozbor času.

## M4 — Ladění
- Evaly tutora (sada 50 úloh × typické chyby), A/B tónu, push notifikace, týdenní e-mail rodiči.
- Revizní nástroj pro `candidates.jsonl` (lidské schvalování → další úlohy do approved přes nový snapshot, ne přímo).
