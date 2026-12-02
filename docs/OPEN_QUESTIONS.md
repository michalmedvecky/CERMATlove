# Otevřené otázky

1. Jen 130 schválených úloh (91 ČJ, 39 M) z 1 786. Na MVP to stačí, ale matiky je málo a celé testy se z toho složit nedají. Potřebujeme revizní pipeline kandidátů (mimo produkční DB), která vyprodukuje nový schválený snapshot.
2. Doména a e-mailový odesílatel pro rodičovské souhrny.
3. LLM provider: ✅ rozhodnuto, OpenAI (vision i tutor), klíč dodá provozovatel. Otevřené: jestli účet má přístup k výchozím modelům (`gpt-5.4-mini`, `gpt-5.5`), jinak je přepsat v env; a zpracování dat dětí u OpenAI (posíláme jen zadání, fotku papíru bez EXIF a text chatu, nic identifikujícího).
4. Kde v K3s poběží Postgres a MinIO (v clusteru vs. existující služby na serveru)? Rozhodne nasazovací agent/provozovatel.

Vyřešeno: pole korpusu (viz `DATA_MODEL.md`), kategorie jsou v korpusu (`skillId`/`nodeId`).
