---
paths: [frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, shared/parity/progression.json, frontend/src/features/workouts/components/workout-detail/SuggestionChips.tsx, mobile/src/features/workouts/SuggestionChips.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-13
---

# ADR-020 – The Progression Assistant Speaks Only When More Is Recommended

Partly superseded by [ADR 027](027-progression-rest-days-and-extra-set-switch.md).

## Context

The rule of ADR 011 suggested one more rep after almost every session, so the assistant was always on screen. The owner asked for a rule based on reliable studies that says when to add weight, how many sets to do and when to hold, and for an assistant that is visible only when this workout should have more. The evidence is in `docs/research/progression-suggestions.md`.

This supersedes the rule, the fixed 2.5 kg step and the "always two chips" point of ADR 011. The rep range, the counted sets, device-level storage (ADR 011) and the opt-in switch (ADR 012) stay.

## Decision

The assistant looks at up to three previous sessions of the exercise and returns one recommendation, or nothing. First match wins:

1. Nothing without a previous session, after a break of more than 28 days, or after a worse session (less weight, or the same weight and at least two reps fewer in total).
2. **More weight**, bottom of the range, same number of sets: every working set at the top of the range in two sessions running at that weight, or above it in the last one, and by Epley the step still leaves the bottom of the range within reach. Never for bodyweight.
3. **One more set**: three level sessions (total reps within ±1), fewer than 10 weekly sets of the least trained primary muscle and fewer than four working sets. Primary muscle 1, secondary 0.5 (ADR 017).
4. **One more rep**: two level sessions.
5. Otherwise nothing: the user is improving or should keep the level.

- The step is the user's "Krok ciężaru" setting (1, 2.5 or 5 kg).
- UI: a short box with the recommendation and its reason in the expanded exercise, and the "Jak ostatnio" / "Sugerowane" chips. With the switch on and no recommendation, neither is shown. With it off, "Jak ostatnio" stays as before.
- Only for a workout in progress.

## Alternative considered

- Show "keep the level" as a message: the owner asked for no assistant in that case.
- Record effort (RIR): the best signal, but one more input per set and a synced column; still open as a later step.
- Deload advice: the one controlled trial found showed no benefit.

## Consequences

- Computed on the device from existing data: no backend, schema or sync change; works offline.
- The 28 days, ±1 rep, two or three sessions and four sets are our assumptions, not study results.
- Unmarked warm-up sets count towards weekly sets, so the advice to add a set may come too rarely, not too often.
- **Guardrail:** `shared/parity/progression.json` in both parity runners; change the fixture first.

---

<!-- PL -->

# ADR-020 – Asystent progresu odzywa się tylko wtedy, gdy zaleca więcej

Częściowo zastąpiony przez [ADR 027](027-progression-rest-days-and-extra-set-switch.md).

## Kontekst

Reguła z ADR 011 podpowiadała jedno powtórzenie więcej po prawie każdym treningu, więc asystent był stale na ekranie. Właściciel poprosił o regułę opartą na rzetelnych badaniach, która mówi, kiedy dołożyć ciężar, ile serii robić i kiedy trzymać poziom, oraz o asystenta widocznego tylko wtedy, gdy w tym treningu ma być więcej. Badania są w `docs/research/progression-suggestions.md`.

Ten ADR zastępuje regułę, stały krok 2,5 kg i punkt „zawsze dwa przyciski” z ADR 011. Zakres powtórzeń, liczone serie, zapis na urządzeniu (ADR 011) i przełącznik (ADR 012) zostają.

## Decyzja

Asystent patrzy na najwyżej trzy poprzednie treningi ćwiczenia i zwraca jedno zalecenie albo nic. Wygrywa pierwsze pasujące:

1. Nic bez poprzedniego treningu, po przerwie dłuższej niż 28 dni albo po gorszym treningu (mniejszy ciężar albo ten sam ciężar i łącznie co najmniej dwa powtórzenia mniej).
2. **Więcej ciężaru**, dół zakresu, tyle samo serii: każda seria robocza na górze zakresu w dwóch treningach z rzędu z tym ciężarem albo powyżej niej w ostatnim, a według Epleya po dołożeniu dół zakresu jest nadal osiągalny. Nigdy przy masie ciała.
3. **Jedna seria więcej**: trzy równe treningi (suma powtórzeń ±1), mniej niż 10 serii w tygodniu na najmniej trenowaną partię wiodącą i mniej niż cztery serie robocze. Partia wiodąca 1, poboczna 0,5 (ADR 017).
4. **Jedno powtórzenie więcej**: dwa równe treningi.
5. W innym przypadku nic: użytkownik robi postępy albo powinien trzymać poziom.

- Krok to ustawienie użytkownika „Krok ciężaru” (1, 2,5 albo 5 kg).
- Interfejs: krótka ramka z zaleceniem i powodem w rozwiniętym ćwiczeniu oraz przyciski „Jak ostatnio” / „Sugerowane”. Przy włączonym przełączniku i braku zalecenia nie widać żadnego z nich. Przy wyłączonym „Jak ostatnio” zostaje jak dotąd.
- Tylko w trwającym treningu.

## Rozważane alternatywy

- Komunikat „trzymaj poziom”: właściciel chciał, żeby asystenta wtedy nie było.
- Zapisywanie wysiłku (RIR): najlepszy sygnał, ale to dodatkowe pole przy każdej serii i synchronizowana kolumna; możliwe później.
- Zalecanie lżejszego tygodnia: jedyne znalezione badanie kontrolowane nie pokazało korzyści.

## Konsekwencje

- Liczone na urządzeniu z istniejących danych: bez zmian w backendzie, schemacie i synchronizacji; działa offline.
- 28 dni, ±1 powtórzenie, dwa lub trzy treningi i cztery serie to nasze założenia, a nie wyniki badań.
- Nieoznaczone serie rozgrzewkowe liczą się do serii w tygodniu, więc zalecenie dołożenia serii może pojawiać się za rzadko, a nie za często.
- **Zabezpieczenie:** `shared/parity/progression.json` w obu runnerach; najpierw zmieniaj fixture.
