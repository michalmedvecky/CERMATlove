---
name: tutor-llm
description: Prompty a integrace externího LLM (vision extrakce z fotky, AI tutor „Vysvětli mi“), guardraily a evaly. Použij pro packages/llm.
---
- Jediné místo s voláním LLM je `packages/llm`. Provider/model z env. Provider je OpenAI (OpenAI SDK, Chat Completions); `FakeProvider` pro testy.
- **Vision extrakce**: vstup = fotka + zadání + očekávaný formát odpovědi, NIKDY správná odpověď. Výstup striktní JSON (`finalAnswer`, `confidence`, `steps[]`, `unreadable`) validovaný schématem (zod). Neplatný výstup = 1 retry, pak „nepřečteno“.
- **Tutor**: dodrž pravidla v `docs/ARCHITECTURE.md` (sokratovsky, krátce, nevyzradit hned, nikdy proti oficiálnímu klíči, nástroj `flag_item`). Tón podle `docs/BRAND.md`.
- Bezpečnost: žák je dítě. Odmítni témata mimo přípravu, laskavě vrať k úloze. Žádné sbírání osobních údajů. Při známkách krize (sebepoškozování apod.) ukaž předpřipravený text s Linkou bezpečí (116 111) a nepokračuj v roli tutora.
- Evaly: `packages/llm/evals` — sada úloh × typické chybné postupy; metriky: nevyzradil předčasně, nerozporoval klíč, délka zprávy, čitelnost pro 14leté. Každá změna promptu = běh evalů v PR.
- Náklady: loguj tokeny do `tutor_messages`, rate-limit na žáka, cache.
