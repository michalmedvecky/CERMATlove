# CERMATlove 💜

Trpělivá, nenásilná a trochu cringe příprava deváťáků na jednotné přijímací zkoušky (CERMAT, matematika + čeština).

- Žák si tempo určuje sám, žádné časové limity v tréninku.
- Denní řada (streak), XP, kategorie „to ti jde / na tomhle zamakej“.
- Samostatný modul **Strategie 60 minut**: jak test rozplánovat, kdy úlohu pustit.
- Matika na papír → vyfotit mobilem přes QR → LLM přečte výsledek → kód porovná s oficiálním klíčem.
- U každé úlohy „Vysvětli mi“: trpělivý tutor, dokud to žák nepochopí.
- Anonymní start (serverové ID zařízení), rodičovský dashboard přes párovací kód.
- Deadline: „stihneš to tímhle tempem?“
- Hosting: K3s.

## Stav
M0 hotové: ověření korpusu (`verify.mjs`), deterministické hodnocení s golden testem všech 130 schválených úloh, schéma DB + migrace, import do Postgresu, CI, Dockerfile, import Job pro K3s. M1 hotové: hratelná PWA v `apps/web` (onboarding s deadlinem, anonymní ID se záchranným kódem, úlohy s obrázky, hodnocení na serveru, řada s chill passem, XP, dnešní mix, mapa kategorií, odhad bodů, „stíháš to?“, nápověda a vysvětlení ze schválené pomoci). Další je M2 (foto z papíru, AI tutor, rodič), viz `docs/ROADMAP.md`.

Korpus se do gitu necommituje. Lokálně ho dej do `./corpus/` (je v `.gitignore`).

Vizuální koncept: https://claude.ai/artifact/JZwTnpsL9rVS6zQMvBpFtR (zdroj `docs/brand-concept.html`).

Začni v [`AGENTS.md`](AGENTS.md). Detaily v [`docs/`](docs/).
