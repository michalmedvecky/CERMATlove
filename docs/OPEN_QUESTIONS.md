# Otevřené otázky

1. Jen 130 schválených úloh (91 ČJ, 39 M) z 1 786. Na MVP to stačí, ale matiky je málo a celé testy se z toho složit nedají. Potřebujeme revizní pipeline kandidátů (mimo produkční DB), která vyprodukuje nový schválený snapshot.
2. Doména a e-mailový odesílatel pro rodičovské souhrny.
3. LLM provider: doporučení Claude (vision + tutor), rozhoduje provozovatel.
4. Kde v K3s poběží Postgres a MinIO (v clusteru vs. existující služby na serveru)? Rozhodne nasazovací agent/provozovatel.

Vyřešeno: pole korpusu (viz `DATA_MODEL.md`), kategorie jsou v korpusu (`skillId`/`nodeId`).
