---
paths: [backend/prisma/schema.prisma, frontend/src/utils/progression.ts, frontend/src/features/workouts/components/workout-detail/SetRowEditable.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, mobile/src/domain/progression.ts, mobile/src/features/workouts/SetRow.tsx, mobile/src/features/workouts/WorkoutItemCard.tsx, mobile/src/db/schema.ts, shared/parity/progression.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 159 — With the Option Off the Reserve Is Not Shown Anywhere

Supersedes the part of point 4 of [ADR 157](157-reps-in-reserve.md) that shows and edits a stored reserve with the option off.

## Context

A set saved with a reserve kept its "zapas 2" button after "Zapas powtórzeń" was switched off. The owner wants the whole look only with the option on.

## Decision

With the option off no set shows a reserve or its button, in a workout in progress and in a finished one. The stored values stay, are shown again once the option is on, and the hints still read them.

## Alternatives considered

- Removing the values when the option is switched off: it would lose what the user entered.

## Consequences

- On a device with the option off nobody sees the reserve entered on another one.
- **Guardrail:** `ReserveSet.test.tsx` (PWA), `reserveSet.test.tsx` (app).

<!-- PL -->

# ADR 159 — Przy wyłączonej opcji zapasu nie widać nigdzie

Zastępuje tę część punktu 4 z [ADR 157](157-reps-in-reserve.md), która pokazuje i pozwala zmieniać zapisany zapas przy wyłączonej opcji.

## Kontekst

Seria zapisana z zapasem miała przycisk „zapas 2” także po wyłączeniu „Zapasu powtórzeń”. Właściciel chce całego tego wyglądu tylko przy włączonej opcji.

## Decyzja

Przy wyłączonej opcji żadna seria nie pokazuje zapasu ani przycisku, w trwającym i w zakończonym treningu. Zapisane wartości zostają, wracają po włączeniu opcji, a podpowiedzi nadal z nich korzystają.

## Rozważone alternatywy

- Usuwanie wartości przy wyłączeniu opcji: przepadłoby to, co użytkownik wpisał.

## Konsekwencje

- Na urządzeniu z wyłączoną opcją nie widać zapasu wpisanego na innym.
- **Zabezpieczenie:** `ReserveSet.test.tsx` (PWA), `reserveSet.test.tsx` (apka).
