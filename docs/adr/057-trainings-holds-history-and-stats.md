---
paths: [frontend/src/features/workouts/components/TrainingsSwitch.tsx, frontend/src/components/app/AuthenticatedApp.tsx, frontend/src/components/navigation/BottomNavigation.tsx, mobile/src/features/workouts/TrainingsSwitch.tsx, mobile/app/(app)/(tabs)/trainings.tsx, mobile/app/(app)/(tabs)/stats.tsx, mobile/src/ui/navigation/BottomBar.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-057 – Treningi Holds Historia and Statystyki Behind One Switch

## Context

With the Start tab (ADR 056) Statystyki left the bottom bar and were reachable only from the drawer. The owner asked (#404) to join Treningi with Statystyki in one tab. The statistics screens are changed by other work, so they should be hosted as they are.

## Decision

1. The Treningi tab has a "Historia | Statystyki" switch on top, in the theme's tab look (`gg-tabs` in the PWA, the theme's `tabs` style in the app), in both clients.
2. Historia and Statystyki stay two separate screens (PWA screens `trainings` and `stats`, app routes `/trainings` and `/stats`); the switch moves between them, so the exercise screen, its back button and the drawer's "Statystyki" keep working unchanged. Both screens light up the Treningi tab in the bar.
3. The statistics screens are not changed; no backend change.

## Alternative considered

- One screen with both lists and a local view state: it would rewire the exercise screen's way back and the drawer, for the same result.
- Statystyki back in the bar instead of Plany: the owner kept Plany in the bar.

## Consequences

- Statystyki are one tap from the bar again; the drawer still opens them directly.
- **Guardrail:** `TrainingsSwitch.test.tsx` and the "Statystyki light up Treningi" cases of `BottomNavigation.test.tsx` (PWA) and `BottomBar.test.tsx` (app).

<!-- PL -->

# ADR-057 – Treningi mają Historię i Statystyki za jednym przełącznikiem

## Kontekst

Po dodaniu zakładki Start (ADR 056) Statystyki zeszły z dolnego paska i były dostępne tylko z szuflady. Właściciel poprosił (#404), żeby połączyć Treningi ze Statystykami w jednej zakładce. Ekrany statystyk zmienia inna praca, więc mają być osadzone bez zmian.

## Decyzja

1. Zakładka Treningi ma na górze przełącznik „Historia | Statystyki” w wyglądzie zakładek motywu (`gg-tabs` w PWA, styl `tabs` motywu w apce), w obu klientach.
2. Historia i Statystyki zostają dwoma osobnymi ekranami (w PWA ekrany `trainings` i `stats`, w apce trasy `/trainings` i `/stats`); przełącznik przechodzi między nimi, więc ekran ćwiczenia, jego powrót i „Statystyki” w szufladzie działają bez zmian. Oba ekrany podświetlają zakładkę Treningi w pasku.
3. Ekrany statystyk się nie zmieniają; bez zmian w backendzie.

## Rozważona alternatywa

- Jeden ekran z obiema listami i lokalnym stanem widoku: trzeba by przerobić powrót z ekranu ćwiczenia i szufladę, dla tego samego efektu.
- Statystyki z powrotem w pasku zamiast Planów: właściciel zostawił Plany w pasku.

## Konsekwencje

- Statystyki znów są o jedno dotknięcie od paska; szuflada nadal otwiera je bezpośrednio.
- **Zabezpieczenie:** `TrainingsSwitch.test.tsx` oraz przypadki „Statystyki light up Treningi” w `BottomNavigation.test.tsx` (PWA) i `BottomBar.test.tsx` (apka).
