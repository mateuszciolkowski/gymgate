---
paths: [frontend/src/features/workouts/components/TrainingsScreen.tsx, mobile/src/features/workouts/TrainingsScreen.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-21
---

# ADR-066 – The Workout List Has No Visible "Historia" Title

## Context

ADR 063 gave the list screen of the "Historia" tab the title "Historia". The "Treningi | Statystyki" switch sits right above it, and the bar tab already says "Historia", so the title repeated what the screen already shows. The owner asked (20.12.2026) to remove it.

## Decision

The list screen shows no visible title in either client; the switch names the screen. The PWA keeps a visually hidden `h1` "Historia" for screen readers. The rest of ADR 063 holds.

## Consequences

- The list starts higher; more workouts fit on the screen.
- **Guardrail:** `TrainingsScreen.test.tsx` in both clients.

<!-- PL -->

# ADR-066 – Lista treningów nie ma widocznego tytułu „Historia”

## Kontekst

ADR 063 nadał ekranowi listy w zakładce „Historia” tytuł „Historia”. Tuż nad nim jest przełącznik „Treningi | Statystyki”, a zakładka w pasku już mówi „Historia”, więc tytuł powtarzał to, co ekran już pokazuje. Właściciel poprosił (20.12.2026) o jego usunięcie.

## Decyzja

Ekran listy nie ma widocznego tytułu w żadnym kliencie; ekran nazywa przełącznik. PWA zostawia ukryty wizualnie `h1` „Historia” dla czytników ekranu. Reszta ADR 063 obowiązuje.

## Konsekwencje

- Lista zaczyna się wyżej; mieści się więcej treningów.
- **Zabezpieczenie:** `TrainingsScreen.test.tsx` w obu klientach.
