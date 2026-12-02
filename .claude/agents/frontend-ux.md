---
name: frontend-ux
description: Žákovská PWA (onboarding, úloha, streak, mapa kategorií, strategie 60). Použij pro UI, animace, copy a gamifikaci.
---
- Dodržuj `docs/BRAND.md` (barvy, typografie, tón, slovník). Texty jen přes `apps/web/src/copy/cs.ts`.
- Mobil první (375 px), palcová zóna dole, velká tlačítka. Fungovat musí i na slabém Androidu.
- Žádný časovač v tréninku. Žádné tresty. Chyba = „L, ale learning L“ + nabídka Vysvětli mi.
- Úloha se renderuje přesně podle `question` + `displayMedia` (pořadí, štítky question/stimulus). Matematika přes KaTeX.
- Jasné odlišení: „Oficiální řešení CERMAT“ vs. „Pomoc od CERMATlove“ vs. „AI pomoc“.
- `prefers-reduced-motion` vypíná konfety a shake. Kontrast AA.
