---
paths: [frontend/src/features/plans/components/PlanVersionsModal.tsx, mobile/src/features/plans/PlanVersionsModal.tsx, frontend/src/features/plans/planVersion.ts, mobile/src/domain/planVersion.ts, shared/parity/planVersionSummary.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-052 – Plan Versions and Change History Are Separate Views, Each Version Has a Detail

## Context

ADR 046 point 6 put everything into one "Historia" dialog: each version with its diff, its exercises behind an arrow and its workouts. The owner (issues #382, #375) found it hard to read and asked to separate the versions of a plan from the history of changes, and to let every version be browsed.

## Decision

This supersedes only point 6 of ADR 046 (the history dialog); the rest of ADR 046 stands, and the backend is unchanged (`GET /api/plans/:id/history`).

1. **"Wersje" replaces "Historia"** in the plan editor (next to "Utwórz nową wersję", which stays). It opens a list: the current version first and outlined, then older ones newest first. A row shows "Wersja N", "Bieżąca", the date range it was current ("od 10 sty" / "10 sty do 1 lut") and the number of workouts. No diff and no workouts in the list.
2. **A version has a detail screen:** results (workouts, total sets, last workout date), its exercises (read-only; the snapshot stores names and order only, no sets or reps), and its workouts (date, name, sets; a tap opens the workout).
3. **"Historia zmian" is its own view** (the diff of each version against the one before), reachable from the list ("Historia zmian") and from a detail ("Co się zmieniło"). Back goes one step: changes or detail to the list.
4. Grouping, ranges, results and Polish plural labels are pure functions in `planVersion.ts` of both clients (`versionSummaries`, `versionRangeLabel`, `workoutCountLabel`, `setCountLabel`), fixture `shared/parity/planVersionSummary.json`.

## Alternative considered

- A new screen route per version: more navigation code in both clients for the same result; one dialog with three views keeps the plan editor's state.
- Per-exercise sets and reps in a version: not in the stored snapshot; adding it needs a backend change and is not needed for this.

## Consequences

- No backend, sync or schema change; installed app builds are unaffected.
- **Guardrail:** both parity suites (`planVersionSummary`), `PlanVersionsModal.test.tsx` (PWA) and `plans.test.tsx` (app).

<!-- PL -->

# ADR-052 – Wersje planu i historia zmian to osobne widoki, każda wersja ma szczegóły

## Kontekst

Punkt 6 ADR 046 wrzucił wszystko do jednego okna „Historia”: każda wersja z różnicami, ćwiczeniami pod strzałką i treningami. Właściciel (#382, #375) uznał je za nieczytelne i poprosił o rozdzielenie wersji planu od historii zmian oraz o możliwość przeglądania każdej wersji.

## Decyzja

To zastępuje tylko punkt 6 ADR 046 (okno historii); reszta ADR 046 obowiązuje, backend bez zmian (`GET /api/plans/:id/history`).

1. **„Wersje” zastępują „Historię”** w edytorze planu (obok „Utwórz nową wersję”, które zostaje). Otwiera się lista: bieżąca wersja pierwsza i obrysowana, potem starsze od najnowszej. Wiersz pokazuje „Wersja N”, „Bieżąca”, zakres dat, w którym wersja była bieżąca („od 10 sty” / „10 sty do 1 lut”) i liczbę treningów. Bez różnic i bez treningów na liście.
2. **Wersja ma ekran szczegółów:** wyniki (treningi, suma serii, data ostatniego treningu), ćwiczenia (tylko do odczytu; migawka przechowuje tylko nazwy i kolejność, bez serii i powtórzeń) oraz treningi (data, nazwa, serie; dotknięcie otwiera trening).
3. **„Historia zmian” to osobny widok** (różnice każdej wersji względem poprzedniej), dostępny z listy („Historia zmian”) i ze szczegółów („Co się zmieniło”). Wstecz cofa o jeden krok: ze zmian lub szczegółów do listy.
4. Grupowanie, zakresy, wyniki i polskie liczebniki to czyste funkcje w `planVersion.ts` obu klientów (`versionSummaries`, `versionRangeLabel`, `workoutCountLabel`, `setCountLabel`), fixture `shared/parity/planVersionSummary.json`.

## Rozważone alternatywy

- Osobna trasa ekranu dla każdej wersji: więcej kodu nawigacji w obu klientach dla tego samego efektu; jedno okno z trzema widokami zachowuje stan edytora planu.
- Serie i powtórzenia ćwiczeń w wersji: nie ma ich w zapisanej migawce; wymagałoby zmiany backendu, a nie jest to potrzebne.

## Konsekwencje

- Bez zmian w backendzie, synchronizacji i schemacie; zainstalowane wersje apki bez wpływu.
- **Zabezpieczenie:** oba zestawy parytetu (`planVersionSummary`), `PlanVersionsModal.test.tsx` (PWA) i `plans.test.tsx` (apka).
