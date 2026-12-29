---
paths: [frontend/src/features/menu/components/UnitsSection.tsx, mobile/src/features/settings/UnitsSection.tsx, frontend/src/utils/unitPlaces.ts, mobile/src/domain/unitPlaces.ts, shared/parity/unitPlaces.json]
owner: "@mateuszciolkowski"
status: superseded
date: 2026-12-29
---

# ADR 135 — Kg or Lb Is Picked in the Settings for Every Exercise

Supersedes the list of ADR 086 that showed only exercises already in lb.

## Context

The setting "Funty na maszynach" was not understood (#640). It was an empty window that sent people to a workout, because it listed only what had been switched there.

## Decision

1. The row is called "Kg czy funty na maszynach" and says "Wszystko w kg" or names the exercises in lb.
2. The window lists every exercise done, with its gyms and machines and a kg/lb switch for each. Those in lb come first.
3. One text at the top says what it is for: the machine shows pounds, the weight is typed in pounds, the history shows kg.
4. The switch in the set editor stays.

## Alternatives considered

- One unit for a whole gym: machines in one gym differ.

## Consequences

- The list is long for someone with many exercises; it scrolls.
- **Guardrail:** `shared/parity/unitPlaces.json`, the tests of `UnitsSection` in both clients.

---

<!-- PL -->

# ADR 135 — Kg albo funty wybiera się w ustawieniach przy każdym ćwiczeniu

Zastępuje listę z ADR 086, która pokazywała tylko ćwiczenia już ustawione na funty.

## Kontekst

Ustawienie „Funty na maszynach” było niezrozumiałe (#640). Było to puste okno, które odsyłało do treningu, bo pokazywało tylko to, co tam przełączono.

## Decyzja

1. Wiersz nazywa się „Kg czy funty na maszynach” i mówi „Wszystko w kg” albo wymienia ćwiczenia w funtach.
2. Okno pokazuje każde zrobione ćwiczenie z jego siłowniami i maszynami oraz przełącznikiem kg/lb przy każdej. Te w funtach są pierwsze.
3. Jeden tekst na górze mówi, do czego to służy: maszyna pokazuje funty, ciężar wpisuje się w funtach, a historia pokazuje kg.
4. Przełącznik w edytorze serii zostaje.

## Rozważone alternatywy

- Jedna jednostka dla całej siłowni: maszyny w jednej siłowni bywają różne.

## Konsekwencje

- Przy wielu ćwiczeniach lista jest długa; przewija się.
- **Zabezpieczenie:** `shared/parity/unitPlaces.json`, testy `UnitsSection` w obu klientach.
