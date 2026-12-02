---
name: grading-engine
description: Deterministické hodnocení odpovědí v packages/grading. Použij pro typy odpovědí, normalizaci a bodování.
---
- Čistě funkční TS, bez sítě a bez DB. Vstup: `answerType`, oficiální `key`/`scoring`, odpověď žáka. Výstup: `{ isCorrect, points, maxPoints, feedbackCode }`.
- Částečné bodování přesně podle `scoring` (např. sady ano/ne, přiřazovací úlohy).
- Normalizace čísel: desetinná čárka i tečka, zlomky, mezery, jednotky jen pokud je klíč připouští.
- Každá úloha z korpusu musí projít golden testem: oficiální odpověď → plný počet bodů. Testy generuj z DB/fixtures, ne ručně opisované.
- Žádné LLM. Žádná „fuzzy“ shoda, kterou klíč nepovoluje.
