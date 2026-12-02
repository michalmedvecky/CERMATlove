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

## M2 — Foto, AI tutor a rodič (2 týdny)
- QR upload, vision extrakce, potvrzení odpovědi.
- Párování rodiče, rodičovský dashboard, deadline forecast.

## M3 — Strategie 60 (1–2 týdny)
- Lekce, ostrá simulace, rozbor času.

## M4 — Ladění
- Evaly tutora (sada 50 úloh × typické chyby), A/B tónu, push notifikace, týdenní e-mail rodiči.
- Revizní nástroj pro `candidates.jsonl` (lidské schvalování → další úlohy do approved přes nový snapshot, ne přímo).
