---
paths: [frontend/src/features/machines/**, mobile/src/features/machines/**, frontend/src/features/workouts/components/workout-detail/MachineSheet.tsx, mobile/src/features/workouts/MachineSheet.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, mobile/src/features/workouts/WorkoutItemCard.tsx, backend/src/modules/gym-machine/**, backend/src/modules/admin/adminMachine*, shared/parity/myMachines.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 169 — A Machine Has a Brand; Nothing Opens by Itself

Supersedes point 7 of [ADR 168](168-machine-sets-itself.md), and the window after a very different weight from its point 4.

## Context

With results at a gym and several ready machines the app cannot know which one was used, so the machine stayed without a name for good. The owner also wants people to build the list of machines simply, helped by the brand, and people who do not care about machines to train without windows opening on them.

## Decision

1. **Nothing about machines opens by itself in a workout.** What the app is unsure of is one line on the open card, which can be left alone. A tap opens the choice.
2. **"Która to maszyna?"** stands there, with up to three photos, when there are results here and several ready machines. The first set without an answer ends it for that equipment at that gym, on that device.
3. **After a very different weight** the card says "Inny ciężar niż ostatnio. Inna maszyna?" (or "Funty czy inna maszyna?"), once per exercise in a workout. The window opens from it.
4. **Brand, optional, on people's machines** (`gym_machines.brand`), when adding one and in its window. Adding is a step of its own with a name already in it ("Brama 2"), so one tap is enough. Brands to tap appear when the field is touched, those of this gym first; a brand changes the name by itself ("Brama Technogym"). The machine used so far is named with its pencil, not in this step.
5. **After the brand** the app shows the ready machines of that maker for the same equipment from any public gym. One tap takes the name, photo and brand.
6. **Such a machine goes to the admin's list for its new gym,** with the brand, name and photo filled in. When it is shared, everybody at that gym who picked the same one moves to the new row.
7. **Only exercises on machines and cables** have any of this (`isMachineExercise`). The brand belongs to the machine at a gym, not to the exercise: the exercise is common to all gyms.

## Alternatives considered

- A brand on the exercise: it would split one exercise into many and break its history between gyms.
- Asking for the brand every time a machine is used: more work for people who do not need it.
- Sharing machines without the admin: photos may show people.

## Consequences

- People who ignore machines see at most one line and their results stay together, as before.
- Suggestions by brand need a network and are few until machines have brands.
- A brand written on another device before the app was updated shows in the app only after that machine changes again; the app never clears it, because it sends only a changed brand.
- **Guardrail:** `myMachines.json` (`brand`), `nameByReady.test.ts`, `machineUi.test.tsx` in both clients, `adminMachine.itest.ts`.

---

<!-- PL -->

# ADR 169 — Maszyna ma markę; nic nie otwiera się samo

Zastępuje punkt 7 z [ADR 168](168-machine-sets-itself.md) oraz okno po zupełnie innym ciężarze z jego punktu 4.

## Kontekst

Gdy na siłowni są wyniki i kilka gotowych maszyn, aplikacja nie wie, która była używana, więc maszyna zostawała bez nazwy na stałe. Właściciel chce też, żeby ludzie w prosty sposób budowali listę maszyn, z pomocą marki, a osoby, których maszyny nie obchodzą, ćwiczyły bez wyskakujących okien.

## Decyzja

1. **Nic o maszynach nie otwiera się samo w treningu.** To, czego aplikacja nie jest pewna, jest jedną linijką na otwartej karcie, którą można zostawić. Wybór otwiera dopiero dotknięcie.
2. **„Która to maszyna?”** stoi tam, z najwyżej trzema zdjęciami, gdy są tu wyniki i kilka gotowych maszyn. Pierwsza seria bez odpowiedzi kończy to dla tego sprzętu na tej siłowni, na tym urządzeniu.
3. **Po zupełnie innym ciężarze** karta mówi „Inny ciężar niż ostatnio. Inna maszyna?” (albo „Funty czy inna maszyna?”), raz na ćwiczenie w treningu. Okno otwiera się z tej linijki.
4. **Marka, nieobowiązkowa, przy maszynach osób** (`gym_machines.brand`), przy dodawaniu i w oknie maszyny. Dodawanie to osobny krok z gotową nazwą („Brama 2”), więc wystarczy jedno dotknięcie. Marki do wyboru pojawiają się po dotknięciu pola, najpierw te z tej siłowni; marka sama zmienia nazwę („Brama Technogym”). Maszynę używaną do tej pory nazywa się ołówkiem, nie w tym kroku.
5. **Po podaniu marki** aplikacja pokazuje gotowe maszyny tego producenta do tego samego sprzętu z każdej publicznej siłowni. Jedno dotknięcie bierze nazwę, zdjęcie i markę.
6. **Taka maszyna trafia na listę administratora dla nowej siłowni,** z wypełnioną marką, nazwą i zdjęciem. Po udostępnieniu wszyscy na tej siłowni, którzy wybrali tę samą, przechodzą na nowy wiersz.
7. **Tylko ćwiczenia na maszynach i wyciągach** mają cokolwiek z tego (`isMachineExercise`). Marka należy do maszyny na siłowni, nie do ćwiczenia: ćwiczenie jest wspólne dla wszystkich siłowni.

## Rozważone alternatywy

- Marka przy ćwiczeniu: rozbiłaby jedno ćwiczenie na wiele i zerwała jego historię między siłowniami.
- Pytanie o markę przy każdym użyciu maszyny: więcej pracy dla osób, które tego nie potrzebują.
- Udostępnianie maszyn bez administratora: na zdjęciach mogą być ludzie.

## Konsekwencje

- Kto nie zwraca uwagi na maszyny, widzi najwyżej jedną linijkę, a jego wyniki zostają razem, jak dotąd.
- Podpowiedzi po marce wymagają sieci i będzie ich mało, dopóki maszyny nie mają marek.
- Marka wpisana na innym urządzeniu przed aktualizacją apki pokaże się w niej dopiero po kolejnej zmianie tej maszyny; apka jej nie skasuje, bo wysyła tylko zmienioną markę.
- **Zabezpieczenie:** `myMachines.json` (`brand`), `nameByReady.test.ts`, `machineUi.test.tsx` w obu klientach, `adminMachine.itest.ts`.
