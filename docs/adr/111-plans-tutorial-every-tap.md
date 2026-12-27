---
paths: [frontend/src/components/app/Tour.tsx, frontend/src/components/app/useTour.ts, frontend/src/utils/tour.ts, mobile/src/features/tour/TourGuide.tsx, mobile/src/features/tour/TourOverlay.tsx, mobile/src/ui/navigation/tourTargets.ts, mobile/src/domain/tour.ts, shared/parity/tour.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 111 — The Plans Tutorial Says What to Do After Every Tap

Extends ADR 100 (points 4 and 5); the rest of it stays.

## Context

The tutorial "Plany" pointed at "Gotowe" and then at "Nowy plan". After either tap nothing said what to do next. The owner reported it.

## Decision

1. **A ready plan:** Plany, "Gotowe", a workout of the plan (its exercises open), "Zacznij z tym planem", "Nowy plan", back to Start. This is the counted path, "n z 6".
2. **An own plan** has its own hints, shown on its screens: "Dodaj dzień", "Dodaj ćwiczenia", "Zapisz", "Dodaj kolejny dzień". They have no number, because only someone who taps "Nowy plan" sees them. They also show in the first guide of a new user.
3. **"Dalej" presses only what shows something** (the ready plans, a workout). It never copies or saves a plan.
4. **The lit button is always in sight:** when it lies under the bottom bar or below the screen, the screen scrolls to it, again after a window closes over it.

## Consequences

- On a computer the days and the exercises are one screen, so "Dodaj kolejny dzień" shows there after saving.
- **Guardrail:** fixture `tour.json`, `Tour.test.tsx` (PWA), `tour.test.tsx` (app).

---

<!-- PL -->

# ADR 111 — Samouczek planów mówi, co zrobić po każdym dotknięciu

Rozszerza ADR 100 (punkty 4 i 5); reszta zostaje.

## Kontekst

Samouczek „Plany” wskazywał „Gotowe”, a potem „Nowy plan”. Po żadnym z tych dotknięć nic nie mówiło, co dalej. Zgłosił to właściciel.

## Decyzja

1. **Gotowy plan:** Plany, „Gotowe”, trening z planu (otwierają się jego ćwiczenia), „Zacznij z tym planem”, „Nowy plan”, powrót na Start. To ścieżka z licznikiem, „n z 6”.
2. **Własny plan** ma swoje podpowiedzi, na swoich ekranach: „Dodaj dzień”, „Dodaj ćwiczenia”, „Zapisz”, „Dodaj kolejny dzień”. Nie mają numeru, bo widzi je tylko ktoś, kto dotknie „Nowy plan”. Pokazują się też w pierwszym przewodniku nowej osoby.
3. **„Dalej” wciska tylko to, co coś pokazuje** (gotowe plany, trening). Nigdy nie kopiuje ani nie zapisuje planu.
4. **Podświetlony przycisk zawsze widać:** gdy leży pod dolnym paskiem albo poniżej ekranu, ekran sam się do niego przewija, także po zamknięciu okna, które go zasłaniało.

## Konsekwencje

- Na komputerze dni i ćwiczenia są na jednym ekranie, więc „Dodaj kolejny dzień” pokazuje się tam po zapisaniu.
- **Zabezpieczenie:** fixture `tour.json`, `Tour.test.tsx` (PWA), `tour.test.tsx` (apka).
