# Database docs

What the schema cannot say: why a table exists, what a column really means, which rules hold across rows. The schema itself is `backend/prisma/schema.prisma` (PostgreSQL through Prisma). Column names are the Prisma field names; no column has a different name in the database.

A schema change and its doc change land in the same commit. The doc guard asks for `docs/database` when `backend/prisma/schema.prisma` or a migration changes, and the sync test `backend/src/docs/database-docs.test.ts` fails when a table or a column is missing here, or is documented but no longer exists. The format of a table doc is in the `database-docs` skill.

## Tables

| table | what one row is |
|---|---|
| [`users`](users.md) | accounts |
| [`exercises`](exercises.md) | exercise catalogue: global and user-created |
| [`exercise_photos`](exercise_photos.md) | photos of an exercise by stage of the movement |
| [`exercise_photo_files`](exercise_photo_files.md) | files of the photos added in the admin panel |
| [`exercise_merges`](exercise_merges.md) | exercises merged into another one: old id to the one that stayed |
| [`workouts`](workouts.md) | training sessions |
| [`gyms`](gyms.md) | gyms a workout can be linked to |
| [`gym_machines`](gym_machines.md) | a user's own machines in a gym |
| [`gym_machine_photos`](gym_machine_photos.md) | a user's own photo of a machine |
| [`shared_machines`](shared_machines.md) | ready machines everybody can pick at a gym |
| [`exercise_gym_photos`](exercise_gym_photos.md) | a user's own photo of an exercise's machine in a gym |
| [`workout_plans`](workout_plans.md) | workout plans |
| [`workout_plan_versions`](workout_plan_versions.md) | one row per plan version (ADR 046) |
| [`workout_plan_items`](workout_plan_items.md) | exercises of a plan, in order |
| [`workout_items`](workout_items.md) | exercises performed in a workout |
| [`exercise_pending_notes`](exercise_pending_notes.md) | notes waiting for the next workout |
| [`workout_sets`](workout_sets.md) | sets of an exercise in a workout |
| [`workout_shares`](workout_shares.md) | a link to a finished workout that opens without an account |
| [`exercise_user_stats`](exercise_user_stats.md) | cached per-exercise statistics of a user |
| [`user_favorite_plans`](user_favorite_plans.md) | plans a user marked as favourite |
| [`sync_changes`](sync_changes.md) | change journal for the native app |
| [`sync_operations`](sync_operations.md) | processed sync push operations |
| [`refresh_tokens`](refresh_tokens.md) | native app sessions |
| [`auth_tokens`](auth_tokens.md) | one-time e-mail tokens |
| [`rate_limit_hits`](rate_limit_hits.md) | shared counters of the auth rate limiters (server-only) |
| [`admin_log`](admin_log.md) | what an admin opened or changed in the admin panel (server-only) |
| [`activity_log`](activity_log.md) | what people do in both clients, for the admin's journal, kept for 90 days |
| [`coach_links`](coach_links.md) | a coach and a trainee, or an open invitation |
| [`coach_plan_notices`](coach_plan_notices.md) | messages to a person about a coach's or admin's change of their plan |
| [`coach_settings_notices`](coach_settings_notices.md) | messages to a trainee about settings their coach changed |

## Enums

- `MuscleGroup` — `CHEST`, `BACK`, `SHOULDERS`, `BICEPS`, `TRICEPS`, `FOREARMS`, `ABS`, `OBLIQUES`, `LOWER_BACK`, `QUADS`, `HAMSTRINGS`, `GLUTES`, `CALVES`, `ADDUCTORS`, `HIP_FLEXORS`, `TRAPS`, `LATS`, `MIDDLE_BACK`, `NECK`, `FULL_BODY`, `UPPER_CHEST`, `LOWER_CHEST`, `FRONT_DELTS`, `SIDE_DELTS`, `REAR_DELTS`, `GLUTE_MEDIUS` (ADR 029), `BICEPS_LONG`, `BICEPS_SHORT`, `BRACHIALIS`, `TRICEPS_LONG`, `TRICEPS_LATERAL`, `TRICEPS_MEDIAL`, `BRACHIORADIALIS`, `WRIST_FLEXORS`, `WRIST_EXTENSORS`, `GASTROCNEMIUS`, `SOLEUS`, `TIBIALIS` (ADR 034).
- `PhotoStage` — `START`, `MIDDLE`, `END`.
- `WorkoutStatus` — `DRAFT`, `COMPLETED`.

## Native app

The native app keeps its own offline copy of the data in a local SQLite database: [mobile/README.md](mobile/README.md).

---

<!-- PL -->

# Dokumentacja bazy danych

To, czego schemat nie powie: po co istnieje tabela, co naprawdę znaczy kolumna, jakie reguły obowiązują między wierszami. Sam schemat to `backend/prisma/schema.prisma` (PostgreSQL przez Prismę). Nazwy kolumn to nazwy pól Prismy; żadna kolumna nie ma w bazie innej nazwy.

Zmiana schematu i zmiana dokumentacji trafiają do tego samego commita. Doc guard wymaga `docs/database`, gdy zmienia się `backend/prisma/schema.prisma` albo migracja, a test zgodności `backend/src/docs/database-docs.test.ts` nie przechodzi, gdy tabeli albo kolumny tutaj brakuje, albo jest opisana, choć już nie istnieje. Format opisu tabeli jest w skillu `database-docs`.

## Tabele

| tabela | czym jest jeden wiersz |
|---|---|
| [`users`](users.md) | konta |
| [`exercises`](exercises.md) | katalog ćwiczeń: globalne i użytkowników |
| [`exercise_photos`](exercise_photos.md) | zdjęcia ćwiczenia według fazy ruchu |
| [`exercise_photo_files`](exercise_photo_files.md) | pliki zdjęć dodanych w panelu admina |
| [`exercise_merges`](exercise_merges.md) | ćwiczenia scalone z innym: stare id i to, które zostało |
| [`workouts`](workouts.md) | sesje treningowe |
| [`gyms`](gyms.md) | siłownie, z którymi można powiązać trening |
| [`gym_machines`](gym_machines.md) | własne maszyny użytkownika na siłowni |
| [`gym_machine_photos`](gym_machine_photos.md) | własne zdjęcie maszyny użytkownika |
| [`shared_machines`](shared_machines.md) | gotowe maszyny, które każdy może wybrać na siłowni |
| [`exercise_gym_photos`](exercise_gym_photos.md) | własne zdjęcie maszyny do ćwiczenia na siłowni |
| [`workout_plans`](workout_plans.md) | plany treningowe |
| [`workout_plan_versions`](workout_plan_versions.md) | po jednym wierszu na wersję planu (ADR 046) |
| [`workout_plan_items`](workout_plan_items.md) | ćwiczenia planu, w kolejności |
| [`workout_items`](workout_items.md) | ćwiczenia wykonane w treningu |
| [`exercise_pending_notes`](exercise_pending_notes.md) | notatki czekające na następny trening |
| [`workout_sets`](workout_sets.md) | serie ćwiczenia w treningu |
| [`workout_shares`](workout_shares.md) | link do zakończonego treningu, który otwiera się bez konta |
| [`exercise_user_stats`](exercise_user_stats.md) | zapamiętane statystyki użytkownika dla ćwiczenia |
| [`user_favorite_plans`](user_favorite_plans.md) | plany oznaczone przez użytkownika jako ulubione |
| [`sync_changes`](sync_changes.md) | dziennik zmian dla aplikacji natywnej |
| [`sync_operations`](sync_operations.md) | przetworzone operacje sync push |
| [`refresh_tokens`](refresh_tokens.md) | sesje aplikacji natywnej |
| [`auth_tokens`](auth_tokens.md) | jednorazowe tokeny e-mailowe |
| [`rate_limit_hits`](rate_limit_hits.md) | wspólne liczniki limiterów auth (tylko serwer) |
| [`admin_log`](admin_log.md) | co admin otworzył lub zmienił w panelu admina (tylko serwer) |
| [`activity_log`](activity_log.md) | co ludzie robią w obu klientach, dla dziennika admina, przez 90 dni |
| [`coach_links`](coach_links.md) | trener i podopieczny albo otwarte zaproszenie |
| [`coach_plan_notices`](coach_plan_notices.md) | wiadomości o zmianie planu przez trenera lub admina |
| [`coach_settings_notices`](coach_settings_notices.md) | wiadomości o ustawieniach zmienionych przez trenera |

## Enumy

- `MuscleGroup` — `CHEST`, `BACK`, `SHOULDERS`, `BICEPS`, `TRICEPS`, `FOREARMS`, `ABS`, `OBLIQUES`, `LOWER_BACK`, `QUADS`, `HAMSTRINGS`, `GLUTES`, `CALVES`, `ADDUCTORS`, `HIP_FLEXORS`, `TRAPS`, `LATS`, `MIDDLE_BACK`, `NECK`, `FULL_BODY`, `UPPER_CHEST`, `LOWER_CHEST`, `FRONT_DELTS`, `SIDE_DELTS`, `REAR_DELTS`, `GLUTE_MEDIUS` (ADR 029), `BICEPS_LONG`, `BICEPS_SHORT`, `BRACHIALIS`, `TRICEPS_LONG`, `TRICEPS_LATERAL`, `TRICEPS_MEDIAL`, `BRACHIORADIALIS`, `WRIST_FLEXORS`, `WRIST_EXTENSORS`, `GASTROCNEMIUS`, `SOLEUS`, `TIBIALIS` (ADR 034).
- `PhotoStage` — `START`, `MIDDLE`, `END`.
- `WorkoutStatus` — `DRAFT`, `COMPLETED`.

## Aplikacja natywna

Aplikacja natywna trzyma własną kopię danych offline w lokalnej bazie SQLite: [mobile/README.md](mobile/README.md).
