---
paths: [frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, frontend/src/features/workouts/components/workout-detail/SetChoiceRow.tsx, mobile/src/features/workouts/SetChoiceRow.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-24
---

# ADR-096 – The Drop Note Stands Out, and the Second Set Says "Poprzednia seria"

Supersedes in part: [ADR 088](088-drop-note-is-calm.md) (point 1: the look of the note) and [ADR 047](047-three-set-choices-no-default.md) (the name of the first choice).

## Context

The owner reported two things from training. "Ostatnio słabiej" on Start is too faint, "transparent", in some themes (#511). From the second set on, "Jak ostatnio" repeats the set just done, not the last workout, so the name is wrong (#499).

## Decision

1. The drop note has a stronger background and border than the cards around it, an icon of a falling line, and its text in the main text colour at 13 px. It stays neutral: no error colour. Its words do not change.
2. The first choice of a set is named "Jak ostatnio" for the first set and "Poprzednia seria" from the second one. The values do not change (`setChoices`).

## Alternative considered

An accent or warning colour for the note: it would read as an error again, which ADR 088 removed.

## Consequences

- The note is the most visible card under the achievements on days after a weaker workout.
- **Guardrail:** `HomeScreen.test.tsx` and `WorkoutItemCard.test.tsx` in both clients.

<!-- PL -->

# ADR-096 – Notatka o spadku jest widoczna, a druga seria mówi „Poprzednia seria”

Częściowo zastępuje: [ADR 088](088-drop-note-is-calm.md) (punkt 1: wygląd notatki) i [ADR 047](047-three-set-choices-no-default.md) (nazwa pierwszego wyboru).

## Kontekst

Właściciel zgłosił dwie rzeczy z treningu. „Ostatnio słabiej” na Starcie jest w niektórych motywach zbyt blade, „przezroczyste” (#511). Od drugiej serii „Jak ostatnio” powtarza serię zrobioną przed chwilą, a nie ostatni trening, więc nazwa jest błędna (#499).

## Decyzja

1. Notatka o spadku ma mocniejsze tło i ramkę niż karty obok, ikonę opadającej linii i tekst 13 px w głównym kolorze tekstu. Zostaje neutralna: bez koloru błędu. Treść się nie zmienia.
2. Pierwszy wybór serii nazywa się „Jak ostatnio” przy pierwszej serii i „Poprzednia seria” od drugiej. Wartości się nie zmieniają (`setChoices`).

## Rozważana alternatywa

Kolor akcentu albo ostrzeżenia dla notatki: znowu wyglądałaby jak błąd, co usunął ADR 088.

## Konsekwencje

- W dni po słabszym treningu notatka jest najbardziej widoczną kartą pod osiągnięciami.
- **Zabezpieczenie:** `HomeScreen.test.tsx` i `WorkoutItemCard.test.tsx` w obu klientach.
