---
paths: [backend/src/modules/user/bodyWeights.ts, backend/src/modules/auth/auth.schema.ts, backend/src/modules/sync/sync.schema.ts, backend/prisma/schema.prisma, frontend/src/utils/bodyWeight.ts, mobile/src/domain/bodyWeight.ts, shared/parity/bodyWeight.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-18
---

# ADR 038 — Body Weight Log on the Account, Changed One Day at a Time

## Context

Bodyweight exercises (pull-ups, dips, push-ups) have no meaningful 1RM or progression from the added load alone: +10 kg × 8 gives an "1RM" of 12.7 kg (#304). The owner decided (2026-12-18) to keep an optional body weight log: a "Dodaj dzisiejszą wagę" button on the Trainings screen (hideable in settings, shown by default), a weight screen whose chart shows only the logged days, and a note when the last entry is old. The weight on a workout's date, plus the added load, feeds the 1RM of bodyweight exercises, and progression suggestions for them use it behind a settings switch "Sugestie korzystają z wagi". Both clients write it; the app also offline.

## Decision

- Storage: a nullable JSON column `users.bodyWeights`, `[{ date: "YYYY-MM-DD", kg }]` ordered by date, one entry a calendar day, kg 20–400 in 0.1 steps, at most 5000 entries.
- A write carries one day: `{ date, kg }` sets that day, `kg: null` removes it. The PWA sends `bodyWeight` in `PATCH /api/auth/me`, the app the sync op `profile.setBodyWeight`; both merge into the stored log under the user-row lock (`mergeBodyWeight`). The log reaches the app in the pulled `profile.bodyWeights`, through the same profile trigger as the weekly goals (ADR 022).
- The weight for a date is the latest entry on or before it, else the earliest entry after it. It is marked stale when that entry is more than 30 days away from the date (for "now": the last entry is older than 30 days). One shared helper per client, parity fixture `shared/parity/bodyWeight.json`.

## Alternative considered

- The whole list per write, as the weekly goals do (ADR 026): two devices logging different days offline would overwrite each other unless the merge guessed intent; one day per write merges with no guessing.
- A separate table with its own sync trigger, pull and push: more plumbing for a handful of rows a month that only the owner reads.

## Consequences

- Two offline devices that log different days keep both; the same day is last write wins.
- Old app builds ignore the new profile field and the PWA ignores nothing it does not show; no client is forced to update.
- The 1RM and progression of bodyweight exercises depend on an optional, possibly old value, so the UI says when it is stale or missing.
- **Guardrail:** `backend/src/modules/user/bodyWeights.test.ts`, `backend/src/modules/sync/body-weights.itest.ts` and the parity fixture `shared/parity/bodyWeight.json`.

<!-- PL -->

# ADR 038 — Dziennik wagi ciała na koncie, zmieniany po jednym dniu

## Kontekst

Ćwiczenia z masą ciała (podciąganie, dipy, pompki) nie mają sensownego 1RM ani progresu liczonego z samego obciążenia: +10 kg × 8 daje „1RM” 12,7 kg (#304). Właściciel zdecydował (2026-12-18) o opcjonalnym dzienniku wagi: przycisk „Dodaj dzisiejszą wagę” na ekranie Treningi (do ukrycia w ustawieniach, domyślnie widoczny), ekran wagi z wykresem tylko z dni z wpisem i informacja, gdy ostatni wpis jest stary. Waga z dnia treningu plus obciążenie zasila 1RM ćwiczeń z masą ciała, a sugestie progresu dla nich korzystają z niej za przełącznikiem „Sugestie korzystają z wagi”. Zapisują ją oba klienty, apka także offline.

## Decyzja

- Zapis: kolumna JSON `users.bodyWeights` (może być NULL), `[{ date: "YYYY-MM-DD", kg }]` według dat, jeden wpis na dzień kalendarzowy, kg 20–400 z krokiem 0,1, najwyżej 5000 wpisów.
- Zapis niesie jeden dzień: `{ date, kg }` ustawia ten dzień, `kg: null` go usuwa. PWA wysyła `bodyWeight` w `PATCH /api/auth/me`, apka operację sync `profile.setBodyWeight`; obie ścieżki scalają go z zapisanym dziennikiem pod blokadą wiersza użytkownika (`mergeBodyWeight`). Dziennik trafia do apki w pobieranym `profile.bodyWeights`, przez ten sam wyzwalacz profilu co cele tygodniowe (ADR 022).
- Waga dla daty to ostatni wpis tego dnia lub wcześniej, a gdy go brak, najwcześniejszy wpis po niej. Jest oznaczona jako nieaktualna, gdy ten wpis dzieli od daty ponad 30 dni (dla „teraz”: ostatni wpis jest starszy niż 30 dni). Jedna wspólna funkcja w każdym kliencie, fixture parytetu `shared/parity/bodyWeight.json`.

## Rozważona alternatywa

- Cała lista przy każdym zapisie, jak przy celach tygodniowych (ADR 026): dwa urządzenia wpisujące różne dni offline nadpisałyby się nawzajem, chyba że scalanie zgadywałoby intencję; jeden dzień na zapis scala się bez zgadywania.
- Osobna tabela z własnym wyzwalaczem, pobieraniem i operacją push: więcej kodu dla kilku wierszy miesięcznie, które czyta tylko właściciel.

## Konsekwencje

- Dwa urządzenia offline wpisujące różne dni zachowują oba wpisy; ten sam dzień: wygrywa ostatni zapis.
- Stare wersje apki ignorują nowe pole profilu; żaden klient nie musi się aktualizować.
- 1RM i progres ćwiczeń z masą ciała zależą od opcjonalnej, czasem starej wartości, więc interfejs mówi, gdy jest nieaktualna albo jej brak.
- **Strażnik:** `backend/src/modules/user/bodyWeights.test.ts`, `backend/src/modules/sync/body-weights.itest.ts` i fixture parytetu `shared/parity/bodyWeight.json`.
