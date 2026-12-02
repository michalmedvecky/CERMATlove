# Architektura

```
 ┌──────────── mobil / desktop (PWA) ────────────┐
 │  Next.js app: /app (žák)  /rodic  /u/[token]   │
 └───────────────┬───────────────────────────────┘
                 │ HTTPS (Traefik ingress v K3s)
 ┌───────────────▼───────────────────────────────┐
 │ web (Next.js server, API routes, 2 repliky)    │
 │  ├ packages/grading  (deterministické)         │
 │  ├ packages/llm ──────────────► externí LLM API │
 │  └ packages/db (Drizzle) ──► PostgreSQL         │
 │                     média/fotky ──► MinIO (S3)  │
 │ worker (stejný image, fronta v Postgresu)      │
 │  └ zpracování fotek, týdenní e-maily, úklid     │
 └────────────────────────────────────────────────┘
 Job: corpus-import (ruční spuštění po novém snapshotu)
```

## Proč takhle
- **Jeden image, dvě role (web/worker)**: jednoduché pro K3s a pro agenty. Fronta přes Postgres (`pg-boss`), žádný Redis navíc.
- **Next.js PWA** místo nativní appky: žádné obchody, instalace „na plochu“, push notifikace přes Web Push.
- **Postgres**: progres, pokusy, mastery; JSONB pro obsah úloh.
- **MinIO**: obrázky úloh (výřezy z korpusu) a dočasné fotky řešení. Presigned URL.

## Identita a soukromí
- První spuštění → `POST /api/device` vrátí náhodný `deviceToken` (256 bitů). Ukládá se do httpOnly cookie + IndexedDB (zálohou pro PWA). Na serveru jen jeho hash.
- **Záchranný kód**: 4 česká slova (např. „kočka-raketa-mrak-pizza“), aby šel progres přenést na jiný mobil. Na serveru jen hash.
- Žádný fingerprinting, žádné jméno. Přezdívka volitelná a jen lokální/zobrazená, ne vyžadovaná.
- **Rodič**: párovací kód od dítěte → rodič si založí účet (magic link e-mailem, nebo jen PIN + uložené zařízení). Rodič vidí agregace, ne obsah.

## Upload fotky (matika na papíře)
1. Na úloze žák klikne „Spočítám na papír“. Desktop zobrazí QR s jednorázovou URL `/u/<uploadToken>` (platnost 15 min, vázaná na žáka + úlohu). Na mobilu se rovnou otevře fotoaparát.
2. Mobil nahraje fotku → server odstraní EXIF, zmenší, uloží do MinIO, zařadí job.
3. Server (zatím přímo v requestu uploadu, bez workeru) pošle fotku + obrázky zadání (`displayMedia`) + **očekávaný formát odpovědi** (ne správnou odpověď!) do vision LLM. Výstup je striktní JSON: `{ finalAnswer, confidence, steps[], unreadable }`.
4. `packages/grading` porovná `finalAnswer` s oficiálním klíčem. Při `confidence < 0.8` žák vidí „Přečetl jsem 42 — je to tak?“ a potvrdí/opraví.
5. Desktop se dotazuje na stav každé 2 s (polling). Nečitelnou fotku jde vyfotit znovu na stejný QR. Kroky z fotky slouží tutorovi („vidím, že ve 2. řádku ti utekla závorka“).
6. Fotka se maže po `PHOTO_RETENTION_HOURS` (default 24).

Proč LLM nedostává správnou odpověď: aby „nečetl“ to, co chce vidět.

## „Vysvětli mi“ — tutor
Vrstvy, v tomto pořadí:
1. `item_help` (schválená pedagogická pomoc z korpusu), pokud existuje — označeno „Pomoc od CERMATlove“.
2. AI tutor: system prompt obsahuje zadání, oficiální klíč, `item_help`, pokus žáka (vč. kroků z fotky) a pravidla:
   - sokratovsky: jeden krok, jedna otázka, čekej na žáka;
   - nikdy neřekni výsledek dřív, než žák udělá aspoň 2 kroky, nebo o něj výslovně požádá podruhé;
   - když žák nerozumí, zkus jiný úhel (obrázek, příklad z reálu, menší čísla);
   - nesmíš tvrdit jiný výsledek než oficiální klíč; při podezření na chybu klíče zavolej nástroj `flag_item`;
   - tón podle `BRAND.md`, max ~60 slov na zprávu.
   - Označeno „AI pomoc — může se splést“.
3. Tlačítka v chatu: „Pořád nechápu“, „Ukaž mi to na obrázku“, „Dej mi podobnou“, „Už to mám 💡“.
- Limity: rate-limit na žáka (např. 40 zpráv/den) kvůli nákladům; cache prvních odpovědí na úlohu.

## Mastery a doporučování
- Každá úloha má z korpusu `skillId` (51 dovedností) a `nodeId` (10 nadkategorií). Mapa kategorií v UI ukazuje `nodeId`, doporučování pracuje se `skillId`.
- Mastery na kategorii: Elo-like skóre žáka vs. obtížnost úlohy (obtížnost z historické úspěšnosti CERMAT, pokud je v korpusu, jinak z bodů). Úroveň 0–5 = kvantily.
- „Dnešní mix“: 1× nejslabší kategorie s nejvyšší váhou v testech, 1× spaced repetition (chybně řešené před 1/3/7 dny), 1× „easy W“.
- Odhad bodů = Σ přes kategorie (P(správně | mastery) × průměrné body kategorie v testu).
- Deadline forecast: lineární trend odhadu bodů za posledních 14 dní, extrapolace k datu zkoušky.

## Prostředí a konfigurace
`DATABASE_URL`, `S3_*`, `LLM_PROVIDER`, `LLM_API_KEY`, `LLM_MODEL_VISION`, `LLM_MODEL_TUTOR`, `PHOTO_RETENTION_HOURS`, `PUBLIC_BASE_URL`, `SMTP_*` (volitelné), `VAPID_*` (push).
Provider: **OpenAI** (Chat Completions, rozhodnutí provozovatele), `LLM_PROVIDER=openai`, klíč `LLM_API_KEY` nebo `OPENAI_API_KEY`. Lehčí model pro extrakci z fotky (`gpt-5.4-mini`), silnější pro tutora (`gpt-5.5`). `LLM_PROVIDER=fake` = deterministický provider pro testy a lokální vývoj. `TUTOR_DAILY_LIMIT` (40).

Pojistky tutora v kódu (`packages/llm/src/tutor.ts`), nejen v promptu: krizová slova → text s Linkou bezpečí bez volání LLM; prozrazení výsledku před povolením → 1 retry, pak bezpečná otázka; `flag_item` → `item_flags`.
