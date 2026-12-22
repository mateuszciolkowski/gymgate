---
paths: [frontend/src/utils/unitPlaces.ts, mobile/src/domain/unitPlaces.ts, frontend/src/utils/weightUnitStore.ts, mobile/src/features/settings/weightUnitStore.ts, frontend/src/features/menu/components/UnitsSection.tsx, mobile/src/features/settings/UnitsSection.tsx, frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx, mobile/src/features/stats/StatsExerciseScreen.tsx, shared/parity/unitPlaces.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-086 – Statistics in One Unit, kg or lb, and the List of Machines in lb

Supersedes in part: [ADR 085](085-pounds-per-machine.md) (point 1: statistics are always in kg).

## Context

The same exercise can be in lb at one gym and in kg at another. The owner wants to see those choices in the settings, and to have records and charts converted to one unit that can be kg or lb.

## Decision

1. Settings → Trening has a section "Jednostki". "Statystyki i wykresy" picks kg or lb. "Funty na maszynach" lists every exercise that is in lb somewhere, with all its gyms and named machines, each with a "kg | lb" switch.
2. The statistics unit applies to the statistics, the exercise screen, "Ciężary na siłowniach", the last result and record in the exercise lists, the "Rekord" tile on Start and what a coach sees of a trainee. The same switch is beside the chart. It does not change what a machine is typed in.
3. Weights are stored and calculated in kg; only the shown value is converted. The default is kg.
4. The list of trainings, a finished workout, its summary and body weight stay in kg.
5. The choice is kept on the device, like the machine units.

## Alternatives considered

- Each record in the unit of its machine: values of one exercise could not be compared, and a chart needs one axis.
- Every exercise in the list, also those only in kg: a long list for a rare choice. A new one is switched in the set editor.

## Consequences

- The phone and the browser can show different units.
- A machine without a finished workout is listed under its own name, because nothing says yet which exercise it is for.
- **Guardrail:** fixtures `unitPlaces.json`, `weightUnit.json`, `sessionTimeline.json` and `exerciseResult.json` in `shared/parity/`; `UnitsSection.test.tsx` (PWA), `unitsSection.test.tsx` and `stats.test.tsx` (app).

---

<!-- PL -->

# ADR-086 – Statystyki w jednej jednostce, kg albo lb, i lista maszyn w lb

Częściowo zastępuje: [ADR 085](085-pounds-per-machine.md) (punkt 1: statystyki zawsze w kg).

## Kontekst

To samo ćwiczenie może być w lb na jednej siłowni i w kg na drugiej. Właściciel chce widzieć te wybory w ustawieniach, a rekordy i wykresy mieć przeliczone na jedną jednostkę, kg albo lb.

## Decyzja

1. Ustawienia → Trening mają sekcję „Jednostki”. „Statystyki i wykresy” wybiera kg albo lb. „Funty na maszynach” wylicza każde ćwiczenie, które gdzieś jest w lb, ze wszystkimi jego siłowniami i nazwanymi maszynami, każda z przełącznikiem „kg | lb”.
2. Jednostka statystyk dotyczy statystyk, ekranu ćwiczenia, „Ciężarów na siłowniach”, ostatniego wyniku i rekordu na listach ćwiczeń, kafelka „Rekord” na Starcie i tego, co trener widzi u podopiecznego. Ten sam przełącznik jest obok wykresu. Nie zmienia tego, w czym wpisuje się ciężar na maszynie.
3. Ciężary są zapisane i liczone w kg; przeliczana jest tylko pokazywana wartość. Domyślnie kg.
4. Lista treningów, zakończony trening, jego podsumowanie i waga ciała zostają w kg.
5. Wybór pamięta urządzenie, tak jak jednostki maszyn.

## Rozważane alternatywy

- Każdy rekord w jednostce swojej maszyny: wyników jednego ćwiczenia nie dałoby się porównać, a wykres potrzebuje jednej osi.
- Na liście wszystkie ćwiczenia, także te tylko w kg: długa lista dla rzadkiego wyboru. Nowe przełącza się w edytorze serii.

## Konsekwencje

- Telefon i przeglądarka mogą pokazywać różne jednostki.
- Maszyna bez zakończonego treningu jest na liście pod własną nazwą, bo nie wiadomo jeszcze, do którego ćwiczenia należy.
- **Zabezpieczenie:** fixture `unitPlaces.json`, `weightUnit.json`, `sessionTimeline.json` i `exerciseResult.json` w `shared/parity/`; `UnitsSection.test.tsx` (PWA), `unitsSection.test.tsx` i `stats.test.tsx` (apka).
