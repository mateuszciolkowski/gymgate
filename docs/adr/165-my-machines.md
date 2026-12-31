---
paths: [frontend/src/utils/myMachines.ts, mobile/src/domain/myMachines.ts, frontend/src/utils/machineSetups.ts, mobile/src/domain/machineSetups.ts, frontend/src/features/machines/**, mobile/src/features/machines/**, backend/src/modules/gym-machine/**, shared/parity/myMachines.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 165 — "Moje maszyny": Each Machine Has a Name, a Photo and Its Exercises

Adds to [ADR 035](035-gym-machines-ratio-on-device.md) and [ADR 163](163-chains-one-spelling-and-shared-machines.md). Partly supersedes [ADR 105](105-own-photo-of-a-machine.md) and [ADR 146](146-own-photo-in-the-exercise-menu.md): on a machine the photo belongs to the machine, not to the exercise.

## Context

The owner wants one place with all machines, their names and photos, and to see on an exercise which machines stand in which gym (#694). A machine is usually for one exercise, a cable station for many. Nobody understood "Standardowa" and "Przełożenie jak zwykle".

## Decision

1. **The list makes itself from workouts.** A machine of one exercise is called like the exercise; shared equipment is called "Brama", "Suwnica" and so on until the user names it.
2. **What is shared is known from the exercise,** not from its equipment type alone (`stationOf`): of the 41 built-in machine exercises 15 use a cable station, others share a pulldown, butterfly, leg press, assisted machine or Smith machine, the rest have a machine of their own.
3. **The user can change it:** "Zmień ćwiczenia" on a machine. No choice means every exercise of the equipment, so one added later belongs too.
4. **History stays.** Items done on the ordinary machine keep no `gymMachineId`; a row marked `ordinary` only names it. Older clients do not get these rows, because they would show a second machine.
5. **One photo per machine:** a small copy travels with the sync and works offline, the full one is read online. Photos from ADR 105 are still shown on an ordinary machine without its own; for an exercise without a machine nothing changes.
6. **In the workout** the name and photo show only when the user named something. Adding a second machine also asks for a name of the first.
7. **A plain question instead of a ratio:** "Czy 25 kg jest tu tak samo ciężkie jak na maszynie „Brama wąska”?" with "Tak" and "Nie", in the machine window; when the workout asks is in [ADR 166](166-first-set-tells-the-machine.md).
8. **Room for a shared list.** Later an admin may make a machine available to everybody, so the photo screen says so and asks for a picture without people. Until then only the owner sees it.

## Alternatives considered

- Creating rows and moving old items to them: rewrites history and conflicts with devices offline.
- Asking for every exercise what it is done on: nobody would fill it in.
- Full photos in the sync: up to 500 kB each.

## Consequences

- An exercise made by the user is recognised by its name; a wrong guess is corrected on the machine.
- A machine of an exercise that is later merged into another keeps its name only in "Moje maszyny".
- **Guardrail:** `myMachines.json` (equipment of every built-in machine exercise, lists, first machine) and `machineSetups.json` in both suites, `gymMachine.itest.ts`, `MyMachinesScreen.test.tsx`, `machines.test.tsx`.

---

<!-- PL -->

# ADR 165 — „Moje maszyny”: każda maszyna ma nazwę, zdjęcie i swoje ćwiczenia

Uzupełnia [ADR 035](035-gym-machines-ratio-on-device.md) i [ADR 163](163-chains-one-spelling-and-shared-machines.md). Częściowo zastępuje [ADR 105](105-own-photo-of-a-machine.md) i [ADR 146](146-own-photo-in-the-exercise-menu.md): na maszynie zdjęcie należy do maszyny, a nie do ćwiczenia.

## Kontekst

Właściciel chce jednego miejsca ze wszystkimi maszynami, ich nazwami i zdjęciami, a przy ćwiczeniu widzieć, jakie maszyny stoją na której siłowni (#694). Maszyna jest zwykle do jednego ćwiczenia, a brama do wielu. Nikt nie rozumiał słów „Standardowa” i „Przełożenie jak zwykle”.

## Decyzja

1. **Lista robi się sama z treningów.** Maszyna do jednego ćwiczenia nazywa się jak ćwiczenie; wspólny sprzęt nazywa się „Brama”, „Suwnica” i tak dalej, dopóki użytkownik go nie nazwie.
2. **To, co jest wspólne, wynika z ćwiczenia,** a nie z samego rodzaju sprzętu (`stationOf`): z 41 wbudowanych ćwiczeń maszynowych 15 robi się na bramie, inne dzielą wyciąg górny, motylka, suwnicę, maszynę ze wspomaganiem albo suwnicę Smitha, a reszta ma własną maszynę.
3. **Użytkownik może to zmienić:** „Zmień ćwiczenia” przy maszynie. Brak wyboru oznacza każde ćwiczenie na tym sprzęcie, więc dodane później też do niego należy.
4. **Historia zostaje.** Pozycje robione na zwykłej maszynie nadal nie mają `gymMachineId`; wiersz oznaczony `ordinary` tylko ją nazywa. Starsi klienci nie dostają tych wierszy, bo pokazaliby drugą maszynę.
5. **Jedno zdjęcie na maszynę:** mała kopia idzie z synchronizacją i działa offline, pełne jest czytane online. Zdjęcia z ADR 105 nadal widać przy zwykłej maszynie bez własnego; przy ćwiczeniu bez maszyny nic się nie zmienia.
6. **Na treningu** nazwę i zdjęcie widać tylko wtedy, gdy użytkownik coś nazwał. Przy dodaniu drugiej maszyny można od razu nazwać pierwszą.
7. **Zwykłe pytanie zamiast przełożenia:** „Czy 25 kg jest tu tak samo ciężkie jak na maszynie „Brama wąska”?” z odpowiedziami „Tak” i „Nie”, w oknie maszyny; kiedy pyta trening, mówi [ADR 166](166-first-set-tells-the-machine.md).
8. **Miejsce na wspólną listę.** Później administrator będzie mógł udostępnić maszynę wszystkim, więc ekran zdjęcia o tym mówi i prosi o zdjęcie bez ludzi. Do tego czasu widzi je tylko właściciel.

## Rozważone alternatywy

- Tworzenie wierszy i przenoszenie do nich starych pozycji: zmienia historię i kłóci się z urządzeniami offline.
- Pytanie przy każdym ćwiczeniu, na czym jest robione: nikt by tego nie wypełnił.
- Pełne zdjęcia w synchronizacji: do 500 kB każde.

## Konsekwencje

- Ćwiczenie dodane przez użytkownika jest rozpoznawane po nazwie; złe rozpoznanie poprawia się przy maszynie.
- Maszyna ćwiczenia, które później połączono z innym, zachowuje nazwę tylko w „Moich maszynach”.
- **Strażnik:** `myMachines.json` (sprzęt każdego wbudowanego ćwiczenia maszynowego, listy, pierwsza maszyna) i `machineSetups.json` w obu zestawach testów, `gymMachine.itest.ts`, `MyMachinesScreen.test.tsx`, `machines.test.tsx`.
