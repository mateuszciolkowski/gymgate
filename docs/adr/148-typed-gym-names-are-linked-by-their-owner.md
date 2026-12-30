---
paths: [shared/parity/typedGyms.json, frontend/src/utils/typedGyms.ts, mobile/src/domain/typedGyms.ts, frontend/src/features/menu/components/TypedGymsRow.tsx, mobile/src/features/settings/TypedGymsRow.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 148 — Gym Names Typed by Hand Are Linked by the Person Who Typed Them

Adds to: [ADR 018](018-gyms-list-and-workout-link.md).

## Context

Before the list of gyms people typed the name into each workout, so one gym has many spellings (#633). Such workouts are linked to no gym: the history filter shows every spelling apart, and the weights of that place count as the home gym's.

## Decision

1. **Ustawienia → "Siłownia i jednostki" has "Połącz siłownie"**, only while there are workouts with a typed name. It lists the names with the number of workouts.
2. Spellings that differ only in case, spaces, signs or Polish letters are one row. A typo stays a row of its own: the app does not guess.
3. A name, then a gym from the usual picker: all its workouts get that gym, as ordinary changes of a workout. It works offline, reaches the other client, and no new operation is needed.

## Alternatives considered

- A migration that matches the names: it would change people's history without them, and a name can mean two branches.
- Suggesting a gym by similarity: chains have many branches with the same name, so the guess would often be wrong.

## Consequences

- Linking also moves the results on machines to that gym, so the hints there start to use them.
- **Guardrail:** `typedGyms.json` in both parity suites, `TypedGymsRow.test.tsx`, `typedGymsRow.test.tsx`.

<!-- PL -->

# ADR 148 — Nazwy siłowni wpisane ręcznie łączy osoba, która je wpisała

Uzupełnia: [ADR 018](018-gyms-list-and-workout-link.md).

## Kontekst

Zanim powstała lista siłowni, nazwę wpisywało się w każdym treningu, więc jedna siłownia ma wiele zapisów (#633). Takie treningi nie są połączone z żadną siłownią: filtr historii pokazuje każdy zapis osobno, a ciężary z tego miejsca liczą się jak z domyślnej siłowni.

## Decyzja

1. **Ustawienia → „Siłownia i jednostki” mają „Połącz siłownie”**, tylko gdy są treningi z wpisaną nazwą. Widać tam nazwy i liczbę treningów.
2. Zapisy różniące się tylko wielkością liter, spacjami, znakami albo polskimi literami to jeden wiersz. Literówka zostaje osobno: aplikacja nie zgaduje.
3. Nazwa, potem siłownia ze zwykłego wyboru: wszystkie jej treningi dostają tę siłownię, jako zwykłe zmiany treningu. Działa bez internetu, trafia do drugiego klienta i nie wymaga nowej operacji.

## Rozważane alternatywy

- Migracja dopasowująca nazwy: zmieniłaby ludziom historię bez ich udziału, a nazwa może oznaczać dwa oddziały.
- Podpowiadanie siłowni po podobieństwie: sieci mają wiele oddziałów o tej samej nazwie, więc podpowiedź często byłaby zła.

## Konsekwencje

- Połączenie przenosi też wyniki na maszynach do tej siłowni, więc tamtejsze podpowiedzi zaczynają z nich korzystać.
- **Zabezpieczenie:** `typedGyms.json` w obu zestawach parity, `TypedGymsRow.test.tsx`, `typedGymsRow.test.tsx`.
