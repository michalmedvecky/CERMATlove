# Datový model

> Ověřeno proti korpusu (schema.json v1, snapshot 2026-12-02, manifest `sourceManifestSha256 c1501cd1…`). Zdroj pravdy pro tabulky je `packages/db/schema.ts`.

## Co v korpusu skutečně je (snapshot v1)
- **130 schválených úloh**: 91 čeština (`CJ`), 39 matematika (`M`). Hlavně testy 2025–2026 (řádný i náhradní termín), pár starších.
- **Typy odpovědí**: `single_choice` (93, A–D/A–E) a `short_numeric` (37). Pravidla: `single_choice_exact_key_1_point` (91), `single_choice_exact_key_2_points` (2), `numeric_exact_1_point` (37).
- **Zadání je obrázek.** `question.prompt` je jen „Oficiální úloha 7, část 7.2 — celé zadání je na obrázku“. Skutečné zadání nese `displayMedia` (1–2 PNG výřezy v pořadí, role `stimulus`/`question`). UI i tutor musí pracovat s obrázky.
- **Kategorie jsou v korpusu**: `skillId` (51 dovedností, např. `m.number.percentages`, `cj.syntax.members`) a `nodeId` (10 nadkategorií, např. `m.geometry`, `cj.reading`). `difficulty` 1–4.
- **Číselné odpovědi**: přesně jen `acceptedInputs` po trim + sloučení mezer + case-fold (např. `["21", "21 žáků"]`). `2,50` ani `5/2` se neuznává, protože to recenzent neschválil.
- **pedagogicalHelp** (`hint` + `explanation`) má všech 130 úloh, status `separately_reviewed_not_official_solution`.
- **officialCommentary** je u všech `null`. 323 oficiálních PDF ze `sources.jsonl` importujeme jako evidenci bez vazby na úlohu.
- `grading.partScoring` obsahuje interní poznámky recenzenta včetně výpočtů sourozeneckých podúloh. **Nikdy se neposílá do UI ani do promptu tutora.**
- Celé testy z toho složit nejdou (např. 2026 řádný má 48 položek, ale ne všechny úlohy každého testu). Ostrá simulace v M3 proto bude „mini test“ ze schválených úloh s přepočteným časem, dokud nepřibudou další schválené úlohy.

## Obsah (z korpusu, read-only pro appku)

| Tabulka | Klíčová pole | Poznámka |
|---|---|---|
| `corpus_snapshots` | id, manifest_sha256, imported_at, counts | Každý import = nový snapshot. Úlohy nesou `snapshot_id`. |
| `items` | id (`cermat:M9A_2025_regular:16.1`), snapshot_id, subject (`CJ`/`M`), exam_id, year, term, variant, item_number, parent_number, skill_id, node_id, difficulty, answer_type, prompt, options, answer_unit, stimulus_ids, subitems, display_media (pořadí!), max_points, active | Jen `status=approved && autoGradable=true` po `corpus:verify`. |
| `item_grading` | score_rule, canonical_answer, accepted_inputs, normalization_policy, item_max_points, parent_max_points, part_scoring (interní), review, source_documents, evidence | **Oficiální klíč.** Čte jen server. |
| `item_help` | hint, explanation, status | **Pedagogická pomoc** z `pedagogicalHelp`. Není oficiální. |
| `official_commentary` | id, document_type, source_url, sha256, exam_year, term, subject, item_id NULL | **Oficiální PDF** ze `sources.jsonl` (vč. `worked_solution`). `item_id` jen při ověřené vazbě (v1 žádná). Kroky se z něj nedomýšlejí. |
| `media_assets` | path, sha256, storage_key | Jen `displayMedia` schválených úloh, ověřené proti manifestu. |

`candidates.jsonl` se do této DB **neimportuje**. Případný revizní nástroj má vlastní schéma `review.*` bez vazby na hodnocení.

## Typy odpovědí
Podporujeme přesně to, co je ve schváleném korpusu (`packages/grading`): `single_choice` a `short_numeric`. Pravidla `subitem_exact_1_point`, `text_exact_1_point` a `an_group_3_4_2_0` z FIELD_GUIDE se zatím nevyskytují; jakmile přijdou v novém snapshotu, verify je vyřadí a je potřeba je doimplementovat s testy.

## Žák a progres

| Tabulka | Pole |
|---|---|
| `students` | id (uuid), device_token_hash, recovery_hash, created_at, nickname NULL, exam_date, target_points NULL, daily_goal (default 3), cringe_level (0–2), timezone |
| `attempts` | id, student_id, item_id, snapshot_id, mode (`practice`/`mix`/`simulation`), answer_raw (JSONB), answer_source (`typed`/`photo`), extracted (JSONB NULL), is_correct, points, max_points, time_spent_ms, help_used (`none`/`hint`/`explanation`/`tutor`), created_at |
| `photo_uploads` | id, student_id, item_id, token_hash, expires_at, status (`waiting`/`processing`/`done`/`failed`), storage_key NULL, result (JSONB `{finalAnswer, confidence, steps[], unreadable}`), error, created_at, deleted_at |
| `tutor_sessions` | id, student_id, item_id, created_at (relace platí 24 h) |
| `tutor_messages` | id, session_id, role (`user`/`assistant`), content, input_tokens, output_tokens, created_at |
| `item_flags` | id, item_id, source (`tutor`/`student`), reason, created_at, status |
| `mastery` | student_id, skill_id, rating, n_attempts, level (0–5), updated_at |
| `daily_activity` | student_id, date, items_done, xp, goal_met, freeze_used |
| `streaks` | student_id, current, longest, freezes_available, last_goal_date |
| `simulations` | id, student_id, test_ref, started_at, finished_at, timeline (JSONB: [{item_id, enter_ms, leave_ms}]), score, analysis (JSONB) |
| `score_estimates` | student_id, date, subject, estimate, ci_low, ci_high |

## Rodič

| Tabulka | Pole |
|---|---|
| `parents` | id, device_token_hash (cookie `cl_par`), created_at. Žádný e-mail. |
| `pairing_codes` | code_hash (HMAC s `RECOVERY_PEPPER`), student_id, expires_at (24 h), used_at, created_at |
| `parent_links` | parent_id, student_id, created_at, revoked_at |

Rodičovské API vrací jen agregace (`daily_activity`, `streaks`, `mastery`, `score_estimates`), nikdy `attempts.answer_raw` ani `tutor_messages`.
