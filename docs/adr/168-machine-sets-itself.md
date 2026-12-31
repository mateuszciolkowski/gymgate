---
paths: [frontend/src/utils/gymMachines.ts, frontend/src/features/machines/DefaultMachine.tsx, mobile/src/features/machines/DefaultMachine.tsx, frontend/src/features/workouts/components/workout-detail/MachineSheet.tsx, mobile/src/features/workouts/MachineSheet.tsx, frontend/src/features/admin/Machines.tsx, backend/src/modules/admin/adminMachine*, shared/parity/myMachines.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 168 — The Machine Sets Itself; the Admin Adds a Brand and a Photo

Supersedes points 3 and 4 of [ADR 167](167-ready-machines-shared-by-an-admin.md) where they ask or need a tap.

## Context

Picking a ready machine took up to four taps and a question. The owner wants the exercise to start on the last machine used at that gym, a newcomer to get one by default and quietly see which, and changes only in the extra options. The admin wants to add their own photo and the brand.

## Decision

1. **An exercise starts on the last machine used at the gym** (as in ADR 165). It is changed only in "⋯" → "Wybierz maszynę".
2. **A machine without a name takes a ready one by itself** when the exercise is opened in a workout: the one most people have at this gym. The card shows its photo and name, without the gym, as plain text. Nothing is asked.
3. **It stays unnamed** when the user already has a machine for the exercise at this gym, when there are results here and several ready ones to choose from, when the user has an older photo of it (ADR 105), or when they removed its name.
4. **No question on picking.** The first pick names the machine used so far, with its results. A pick in place of a ready one nobody trained on replaces it; next to one with results it is one more machine. A very different weight still brings up "To inna maszyna?".
5. **The admin shares from the list:** the machine to check is open there with its photo, name and brand; "Dodaj dla wszystkich" is one tap and "Cofnij" takes it back. A person still looks at every photo, because there may be people in it.
6. **The admin's photo** replaces the one of the ready machine, also for everybody without a photo of their own.
7. **Brand** is kept on the ready machine only; people's machines reach it through `sharedId`. Known brands are proposed, so the spelling stays one.

## Alternatives considered

- Photos to tap on the exercise card: one more choice before the first set, which the owner does not want.
- Showing the ready machine without saving it: nothing would show offline.
- A brand on every user's machine: one more field for everybody, while only the shared list needs it now.

## Consequences

- When only one of several machines is on the list, the name can be wrong until the user changes it; results are not lost.
- What is set by itself counts as picked, so the most picked one tends to stay first.
- Proposing the same machine at gyms of other chains by its brand is not built yet; the brand is stored for it.
- The removed name is remembered on the device only.
- **Guardrail:** `myMachines.json` (`defaultReady`), `nameByReady.test.ts`, `machineUi.test.tsx`, `adminMachine.itest.ts`, `adminPanel.test.tsx`.

---

<!-- PL -->

# ADR 168 — Maszyna ustawia się sama; administrator dodaje markę i zdjęcie

Zastępuje punkty 3 i 4 z [ADR 167](167-ready-machines-shared-by-an-admin.md) tam, gdzie pytają albo wymagają dotknięcia.

## Kontekst

Wybór gotowej maszyny zajmował do czterech dotknięć i jedno pytanie. Właściciel chce, żeby ćwiczenie zaczynało na ostatniej maszynie z tej siłowni, nowa osoba miała ją ustawioną domyślnie i dyskretnie widziała którą, a zmiana była tylko w dodatkowych opcjach. Administrator chce dodać własne zdjęcie i markę.

## Decyzja

1. **Ćwiczenie zaczyna na ostatniej maszynie z tej siłowni** (jak w ADR 165). Zmienia się ją tylko w „⋯” → „Wybierz maszynę”.
2. **Maszyna bez nazwy sama bierze gotową,** gdy ćwiczenie jest otwarte w treningu: tę, którą na tej siłowni ma najwięcej osób. Karta pokazuje jej zdjęcie i nazwę, bez siłowni, jako zwykły tekst. O nic nie pyta.
3. **Zostaje bez nazwy,** gdy użytkownik ma już na tej siłowni maszynę do tego ćwiczenia, gdy są tu wyniki i kilka gotowych do wyboru, gdy ma jej starsze zdjęcie (ADR 105) albo gdy usunął jej nazwę.
4. **Bez pytania przy wyborze.** Pierwszy wybór nazywa maszynę używaną do tej pory, razem z wynikami. Wybór w miejsce gotowej, na której nikt nie ćwiczył, zastępuje ją; obok maszyny z wynikami to kolejna maszyna. Przy zupełnie innym ciężarze nadal pada „To inna maszyna?”.
5. **Administrator udostępnia z listy:** maszyna do sprawdzenia jest tam otwarta ze zdjęciem, nazwą i marką; „Dodaj dla wszystkich” to jedno dotknięcie, a „Cofnij” to odwraca. Na każde zdjęcie nadal patrzy człowiek, bo mogą być na nim ludzie.
6. **Zdjęcie administratora** zastępuje zdjęcie gotowej maszyny, także u wszystkich bez własnego.
7. **Marka** jest tylko przy gotowej maszynie; maszyny osób dochodzą do niej przez `sharedId`. Znane marki są podpowiadane, więc pisownia jest jedna.

## Rozważone alternatywy

- Zdjęcia do dotknięcia na karcie ćwiczenia: jeszcze jeden wybór przed pierwszą serią, którego właściciel nie chce.
- Pokazywanie gotowej maszyny bez zapisu: offline nic by nie było widać.
- Marka przy każdej maszynie użytkownika: kolejne pole dla wszystkich, a na razie potrzebuje jej tylko wspólna lista.

## Konsekwencje

- Gdy na liście jest tylko jedna z kilku maszyn, nazwa może być błędna, dopóki użytkownik jej nie zmieni; wyniki nie giną.
- To, co ustawiło się samo, liczy się jako wybrane, więc najczęściej wybierana zwykle zostaje pierwsza.
- Podpowiadanie po marce tej samej maszyny na siłowniach innych sieci nie jest jeszcze zrobione; marka jest na to zapisywana.
- Usunięta nazwa jest pamiętana tylko na urządzeniu.
- **Zabezpieczenie:** `myMachines.json` (`defaultReady`), `nameByReady.test.ts`, `machineUi.test.tsx`, `adminMachine.itest.ts`, `adminPanel.test.tsx`.
