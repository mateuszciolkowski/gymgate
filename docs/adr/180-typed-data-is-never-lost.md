---
paths: [frontend/src/features/workouts/components/workout-detail/openNotes.ts, mobile/src/features/workouts/openNotes.ts, mobile/src/sync/issues.ts, mobile/src/features/liveActivity/content.ts, backend/src/modules/sync/sync.service.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 180 — What a Person Typed Is Saved Without Asking

## Context

The audit of 2027-01-02 found ways to lose typed data: a note still open when the workout was finished, a weight typed while the delete of that day waited for "Cofnij", a workout the server refused, and a lock-screen button that saved its set to another exercise.

## Decision

1. An exercise note being typed is saved by itself: on "Zakończ trening", when its card leaves the screen and when the app is hidden (the owner chose this over a question). "Anuluj" still throws it away.
2. The exercises and sets of a workout the server refused belong to that one issue. "Ponów" sends them all again, in order. Logging out counts refused changes as unsent and asks.
3. The server accepts a start up to a year old, not 30 days, in `workout.create` and `POST /api/workouts`. Older is still a wrong clock.
4. A lock-screen button carries the exercise, the set it shows and the number of sets it was offered after. A second tap or an old card adds nothing. Without an earlier result there is no button.

## Alternative considered

- A question "Masz niezapisaną notatkę": one more window in the middle of a workout.

## Consequences

- A note saved on leaving can hold a half-written word; it is edited like any other.
- App builds from before this change still drop the sets on "Ponów".
- **Guardrail:** `openNotes.test.tsx`, `WorkoutItemCard.test.tsx` (app), `SyncIssuesBanner.test.tsx`, `runActivityButton.test.ts`, `sync-push.itest.ts`.

---

<!-- PL -->

# ADR 180 — To, co ktoś wpisał, zapisuje się bez pytania

## Kontekst

Audyt z 2027-01-02 znalazł sposoby na utratę wpisanych danych: notatka otwarta przy kończeniu treningu, waga wpisana, gdy usunięcie tego dnia czekało na „Cofnij”, trening odrzucony przez serwer i przycisk na ekranie blokady, który zapisywał serię do innego ćwiczenia.

## Decyzja

1. Pisana notatka do ćwiczenia zapisuje się sama: przy „Zakończ trening”, gdy jej karta znika z ekranu i gdy aplikacja się chowa (właściciel wybrał to zamiast pytania). „Anuluj” nadal ją odrzuca.
2. Ćwiczenia i serie treningu odrzuconego przez serwer należą do tego jednego zgłoszenia. „Ponów” wysyła wszystko jeszcze raz, po kolei. Wylogowanie liczy odrzucone zmiany jako niewysłane i pyta.
3. Serwer przyjmuje start sprzed najwyżej roku, a nie 30 dni, w `workout.create` i `POST /api/workouts`. Starszy to nadal zły zegar.
4. Przycisk na ekranie blokady niesie ćwiczenie, pokazaną serię i liczbę serii, po której ją zaproponowano. Drugie dotknięcie albo stara karta nic nie dodają. Bez wcześniejszego wyniku przycisku nie ma.

## Rozważana alternatywa

- Pytanie „Masz niezapisaną notatkę”: kolejne okno w środku treningu.

## Konsekwencje

- Notatka zapisana przy wyjściu może mieć urwane słowo; poprawia się ją jak każdą inną.
- Wersje apki sprzed tej zmiany nadal gubią serie po „Ponów”.
- **Zabezpieczenie:** `openNotes.test.tsx`, `WorkoutItemCard.test.tsx` (apka), `SyncIssuesBanner.test.tsx`, `runActivityButton.test.ts`, `sync-push.itest.ts`.
