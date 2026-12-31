---
paths: [frontend/src/utils/plates.ts, frontend/src/features/workouts/components/workout-detail/PlatesLine.tsx, frontend/src/features/workouts/components/workout-detail/SetChoiceRow.tsx, mobile/src/domain/plates.ts, mobile/src/features/workouts/PlatesLine.tsx, mobile/src/features/workouts/SetChoiceRow.tsx, shared/parity/plates.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 171 — Plates Are Drawn in the Button of Their Weight

Supersedes point 2 of [ADR 153](153-plates-for-a-barbell.md); the switch, the bar and the rest stay.

## Context

With two weights offered, the plates were two lines of text under the buttons, and the eye had to match them. The owner asked for another way to show them.

## Decision

1. **Each button draws its own plates** for one side of the bar: a heavier plate is taller and has its weight inside. Three or more of one plate are one with a count ("3×20").
2. **What the plates cannot make** is written under the drawing ("brakuje 1 kg", "Sam gryf").
3. **One line under the buttons** says that this is one side and which bar is counted; a tap changes the bar.
4. The button reads the plates aloud in words.

## Alternatives considered

- Colours of competition plates: gyms use other colours, and the drawing would shout next to the rest of the screen.

## Consequences

- The buttons are taller, only for barbell exercises with the option on.
- **Guardrail:** `shared/parity/plates.json` (`stack`), `PlatesLine.test.tsx` in both clients.

<!-- PL -->

# ADR 171 — Talerze narysowane w przycisku swojego ciężaru

Zastępuje punkt 2 z [ADR 153](153-plates-for-a-barbell.md); przełącznik, gryf i reszta zostają.

## Kontekst

Przy dwóch proponowanych ciężarach talerze były dwiema linijkami tekstu pod przyciskami i trzeba było je dopasowywać wzrokiem. Właściciel poprosił o inny sposób pokazania.

## Decyzja

1. **Każdy przycisk rysuje swoje talerze** na jedną stronę gryfu: cięższy talerz jest wyższy, a w środku ma swoją wagę. Od trzech takich samych jest jeden z liczbą („3×20”).
2. **Czego talerzami nie da się złożyć**, jest napisane pod rysunkiem („brakuje 1 kg”, „Sam gryf”).
3. **Jedna linijka pod przyciskami** mówi, że to jedna strona i jaki gryf jest liczony; dotknięcie zmienia gryf.
4. Czytnik ekranu czyta talerze słowami razem z przyciskiem.

## Rozważone alternatywy

- Kolory talerzy z zawodów: na siłowniach bywają inne, a rysunek krzyczałby obok reszty ekranu.

## Konsekwencje

- Przyciski są wyższe, tylko w ćwiczeniach ze sztangą przy włączonej opcji.
- **Zabezpieczenie:** `shared/parity/plates.json` (`stack`), `PlatesLine.test.tsx` w obu klientach.
