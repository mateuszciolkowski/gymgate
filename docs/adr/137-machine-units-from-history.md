---
paths: [frontend/src/utils/weightUnit.ts, mobile/src/domain/weightUnit.ts, frontend/src/utils/weightUnitStore.ts, mobile/src/features/settings/weightUnitStore.ts, mobile/src/features/workouts/useUnitsFromHistory.ts, frontend/src/features/menu/components/UnitsSection.tsx, mobile/src/features/settings/UnitsSection.tsx, shared/parity/weightUnit.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 137 — Kg or Lb Is Switched Only in the Workout, and Remembered From the History

Supersedes: ADR 135 and the list of machines in ADR 086 (point 1).

## Context

The settings window with kg or lb for each machine was still not understood (#640). The same switch is in the set editor, where the person sees the machine. The choice was kept only on one device, so the other client and a new phone did not know it.

## Decision

1. The window and its row are gone from the settings. The switch in the set editor stays. "Jednostki" keeps the unit of statistics.
2. The unit is remembered for a named machine, or for the exercise in one gym (ADR 085). The same exercise in another gym has its own unit.
3. Without a choice on the device, the unit comes from the finished workouts: 61.23 kg can only be 135 lb typed in pounds, and 62.5 kg is kg. The last set that tells it, from the newest workout, decides. A weight that fits both tells nothing.
4. A choice made on the device wins over the history, also a choice of kg.

## Alternatives considered

- A unit column synced with the account: a migration and a new sync operation for something the saved weights already say.
- Guessing the unit of other machines in the gym: a wrong guess saves wrong weights (ADR 085).

## Consequences

- A phone and a browser agree after the first finished workout. If both have a choice of their own, each keeps it.
- Going back to kg needs the set editor of that exercise.
- **Guardrail:** `history` and `picked` in `shared/parity/weightUnit.json`, the tests of `UnitsSection` in both clients.

---

<!-- PL -->

# ADR 137 — Kg albo funty przełącza się tylko w treningu, a aplikacja pamięta je z historii

Zastępuje: ADR 135 i listę maszyn z ADR 086 (punkt 1).

## Kontekst

Okno w ustawieniach z kg albo lb przy każdej maszynie nadal było niezrozumiałe (#640). Ten sam przełącznik jest w edytorze serii, czyli tam, gdzie człowiek widzi maszynę. Wybór był zapisany tylko na jednym urządzeniu, więc drugi klient i nowy telefon go nie znały.

## Decyzja

1. Okno i jego wiersz znikają z ustawień. Przełącznik w edytorze serii zostaje. W „Jednostkach” zostaje jednostka statystyk.
2. Jednostka jest zapamiętana dla nazwanej maszyny albo dla ćwiczenia na jednej siłowni (ADR 085). To samo ćwiczenie na innej siłowni ma własną.
3. Bez wyboru na urządzeniu jednostka wynika z zakończonych treningów: 61,23 kg to na pewno wpisane 135 lb, a 62,5 kg to kg. Decyduje ostatnia seria z najnowszego treningu, po której to widać. Ciężar pasujący do obu nic nie mówi.
4. Wybór na urządzeniu jest ważniejszy niż historia, także wybór kg.

## Rozważone alternatywy

- Kolumna z jednostką na koncie: migracja i nowa operacja synchronizacji dla czegoś, co mówią już zapisane ciężary.
- Zgadywanie jednostki innych maszyn na siłowni: zły strzał zapisuje złe ciężary (ADR 085).

## Konsekwencje

- Telefon i przeglądarka zgadzają się po pierwszym zakończonym treningu. Jeśli na obu coś wybrano, każde trzyma swoje.
- Powrót na kg wymaga edytora serii w tym ćwiczeniu.
- **Zabezpieczenie:** `history` i `picked` w `shared/parity/weightUnit.json`, testy `UnitsSection` w obu klientach.
