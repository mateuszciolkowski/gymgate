---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json, frontend/src/features/menu/components/ProgressionSettingsModal.tsx, mobile/src/features/settings/ProgressionSettingsModal.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-15
---

# ADR-027 – No Progression After 10 Days Without Training; the Extra Set Can Be Switched Off

## Context

Partly supersedes [ADR 020](020-progression-assistant-only-when-more.md): its rule 1 gains a second break and its rule 3 becomes optional. The rest of ADR 020 stays.

Owner feedback #294 (2026-12-15): the extra set should be something the user chooses, and after a week or two without training strength may be lower, so the assistant should not ask for more. ADR 020 only holds back after 28 days since that exercise, so an exercise done once a week cannot be the measure. The owner chose 10 days since the last workout of any kind.

## Decision

1. No recommendation when the current workout comes 10 or more days after the previous workout of any kind (`MAX_REST_DAYS`, `daysSinceLastWorkout` in the exercise history). The 28-day rule per exercise stays.
2. A device setting "Proponuj dodatkową serię" (`extraSets`, on by default) in "Ustawienia sugestii". Off: rule 3 of ADR 020 (one more set) is skipped, and three level sessions get one more rep instead.

## Alternative considered

- 7 or 14 days: 7 hits a normal week off after a busy one, 14 lets two weaker weeks pass; the owner picked 10.
- Suggest a lighter weight after the break: ADR 020 never lowers the weight and the one deload trial showed no benefit; holding the level is enough.

## Consequences

- Still computed on the device from existing data: no backend, schema or sync change. Old stored settings without `extraSets` read as on.
- **Guardrail:** `shared/parity/progression.json` cases "10 days without any workout", "9 days without any workout" and "extra sets switched off", run by both clients' parity tests.

<!-- PL -->

# ADR-027 – Bez progresji po 10 dniach bez treningu; dodatkową serię można wyłączyć

## Kontekst

Częściowo zastępuje [ADR 020](020-progression-assistant-only-when-more.md): jego reguła 1 dostaje drugą przerwę, a reguła 3 staje się opcjonalna. Reszta ADR 020 zostaje.

Uwaga właściciela #294 (2026-12-15): dodatkowa seria ma być do wyboru, a po tygodniu czy dwóch bez treningu siła może być mniejsza, więc asystent nie powinien proponować więcej. ADR 020 wstrzymuje się dopiero po 28 dniach od tego ćwiczenia, a ćwiczenie robione raz w tygodniu nie może być miarą. Właściciel wybrał 10 dni od ostatniego dowolnego treningu.

## Decyzja

1. Brak podpowiedzi, gdy bieżący trening jest 10 lub więcej dni po poprzednim dowolnym treningu (`MAX_REST_DAYS`, `daysSinceLastWorkout` w historii ćwiczenia). Reguła 28 dni dla ćwiczenia zostaje.
2. Ustawienie na urządzeniu „Proponuj dodatkową serię” (`extraSets`, domyślnie włączone) w „Ustawieniach sugestii”. Wyłączone: reguła 3 z ADR 020 (jedna seria więcej) jest pomijana, a trzy treningi na tym samym poziomie dają jedno powtórzenie więcej.

## Rozważona alternatywa

- 7 albo 14 dni: 7 trafia w zwykły wolny tydzień po zajętym, 14 przepuszcza dwa słabsze tygodnie; właściciel wybrał 10.
- Proponować mniejszy ciężar po przerwie: ADR 020 nigdy nie obniża ciężaru, a jedyne badanie lżejszego tygodnia nie pokazało korzyści; utrzymanie poziomu wystarcza.

## Konsekwencje

- Nadal liczone na urządzeniu z istniejących danych: bez zmian w backendzie, schemacie i synchronizacji. Stare ustawienia bez `extraSets` czytane są jako włączone.
- **Zabezpieczenie:** przypadki „10 days without any workout”, „9 days without any workout” i „extra sets switched off” w `shared/parity/progression.json`, uruchamiane przez testy parytetu obu klientów.
