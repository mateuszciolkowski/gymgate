---
paths: [frontend/src/utils/gymSearch.ts, frontend/src/utils/machineSetups.ts, frontend/src/features/workouts/components/workout-detail/MachineDialog.tsx, mobile/src/domain/gymSearch.ts, mobile/src/domain/machineSetups.ts, mobile/src/features/workouts/MachineDialog.tsx, shared/parity/machineSetups.json, shared/parity/gymSearch.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 155 — At Another Branch of a Chain the App Asks "Ta sama maszyna?"

## Context

Branches of one chain often have the same machines, but every gym has its own history (ADR 035), so a second branch started from nothing (#658). They do not always have the same machines, so joining them without asking would give wrong weights. Two branches also had the same name on the screen. The owner chose one question per exercise.

## Decision

1. **The question** stands in the exercise card in place of the set buttons: "Ta sama maszyna?", the other branch and the last weight there, "Tak" and "Nie, inna". It comes the first time an exercise is done on the standard machine of a branch, when its reference machine (ADR 035) is at another branch of the chain. It replaces the dialog "Inna maszyna niż ostatnio" there.
2. **"Tak"** is the existing "same as usual" choice: one history and the same weights, remembered for that gym. **"Nie, inna"** keeps the histories apart.
3. **A chain is known by name:** a short list of chains by the beginning of the name, or two gyms with the same name that is not a common word ("Siłownia"). Nothing new is stored.
4. **Gyms that share a name** are shown with the street, else the city, in the machine names and statistics.

## Alternatives considered

- One question for the whole branch: faster, but one different machine spoils the hint.
- A chain column in the gym list: a migration and upkeep for something the name already says.

## Consequences

- A chain missing from the list, with different branch names, gets the old dialog.
- **Guardrail:** `shared/parity/machineSetups.json` (`chain`), `shared/parity/gymSearch.json` (`names`, `sameChain`), `machineUi.test.tsx` in both clients.

<!-- PL -->

# ADR 155 — W innym oddziale sieci aplikacja pyta „Ta sama maszyna?”

## Kontekst

Oddziały jednej sieci często mają te same maszyny, ale każda siłownia ma własną historię (ADR 035), więc drugi oddział zaczynał od zera (#658). Nie zawsze maszyny są te same, więc łączenie bez pytania dawałoby złe ciężary. Dwa oddziały miały też na ekranie tę samą nazwę. Właściciel wybrał jedno pytanie przy ćwiczeniu.

## Decyzja

1. **Pytanie** stoi w karcie ćwiczenia zamiast przycisków serii: „Ta sama maszyna?”, drugi oddział i ostatni ciężar stamtąd, „Tak” i „Nie, inna”. Pojawia się przy pierwszym wykonaniu ćwiczenia na zwykłej maszynie oddziału, gdy jego maszyna odniesienia (ADR 035) jest w innym oddziale sieci. Zastępuje tam okno „Inna maszyna niż ostatnio”.
2. **„Tak”** to istniejący wybór „jak zwykle”: jedna historia i te same ciężary, zapamiętane dla tej siłowni. **„Nie, inna”** trzyma historie osobno.
3. **Sieć rozpoznaje nazwa:** krótka lista sieci po początku nazwy albo dwie siłownie o tej samej nazwie, która nie jest zwykłym słowem („Siłownia”). Nic nowego nie jest zapisywane.
4. **Siłownie o tej samej nazwie** mają obok ulicę, a bez niej miasto, w nazwach maszyn i statystykach.

## Rozważone alternatywy

- Jedno pytanie na cały oddział: szybciej, ale jedna inna maszyna psuje podpowiedź.
- Kolumna z siecią na liście siłowni: migracja i utrzymanie czegoś, co mówi już nazwa.

## Konsekwencje

- Sieć spoza listy, z różnymi nazwami oddziałów, dostaje dotychczasowe okno.
- **Zabezpieczenie:** `shared/parity/machineSetups.json` (`chain`), `shared/parity/gymSearch.json` (`names`, `sameChain`), `machineUi.test.tsx` w obu klientach.
