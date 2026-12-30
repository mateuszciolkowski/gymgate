---
paths: [backend/scripts/gyms-osm.ts, backend/prisma/data/chain-clubs.json, backend/prisma/data/gyms-pl.json, frontend/src/utils/gymSearch.ts, frontend/src/utils/machineSetups.ts, frontend/src/utils/machineRatio.ts, mobile/src/domain/gymSearch.ts, mobile/src/domain/machineSetups.ts, mobile/src/domain/machineRatio.ts, shared/parity/machineSetups.json, shared/parity/gymSearch.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 163 — Chains Have One Spelling, and a Machine of One Branch Is Offered at the Others

Adds to [ADR 018](018-gyms-list-and-workout-link.md) and [ADR 155](155-same-machine-at-another-branch.md).

## Context

The owner wants the full list of gyms, consistent by brand, so that at another branch the app can say: you did it like this at another gym of the chain, it is probably the same machine. The map of OpenStreetMap lacked many clubs (168 of about 275 of Zdrofit), wrote one chain in several ways and still had clubs that changed owner. The question from ADR 155 worked only when the usual machine was at another branch, and a machine with a name could not be picked elsewhere.

## Decision

1. **Clubs of big chains come from the chains' own public pages:** Zdrofit, Well Fitness, 36 Minut, Just GYM, CityFit, RMG GYM and Calypso. Only the name, address, coordinates and page address are kept, in `chain-clubs.json`. A site that forbids automated reading is not read: Xtreme Fitness Gyms stays with the map.
2. **A club already on the map keeps its key,** so linked workouts stay linked: the same chain nearby, or a club taken over by the chain at the same address (Fabryka Formy by Zdrofit, Smart Gym by Well Fitness). A club missing on the map gets the key `chain/<page>` in `osmId`.
3. **Every chain has one spelling** (`CHAINS` in `gyms-osm.ts`), then the mall or district: "Zdrofit Arkadia". Clubs of one city that would still have the same name get the street: "Zdrofit, Pawia 5", because a workout shows only the name. The clients know the same chains by name; still no column for it.
4. **"Ta sama maszyna?" also asks about a named machine** of another branch, and also when the usual gym is of another chain. "Tak" puts the exercise on that very machine, so the history, hints and records are one, and it is remembered at this branch.
5. **"Na której maszynie?" lists the named machines of the other branches** after those of this gym.

## Alternatives considered

- A brand column: the name says it, and gyms added by people would not have it.
- Joining the machines of a chain without asking: branches do not always have the same ones.
- Google Maps as the source: its terms forbid keeping such a list.

## Consequences

- The ordinary machine of a branch that is not the usual one still cannot be joined; giving it a name solves it.
- The clubs of chains age like the map; they were read by hand on 2026-12-30.
- A gym that disappeared from the sources stays in the database, because the import never deletes.
- An import writes its own name, address and place over a change made in the admin panel for the same row.
- **Guardrail:** `gyms-osm.test.ts` (names, taken-over clubs, the same chains as in the clients), `machineSetups.json` (`chain`), `machineRatio.json` (`lastSetup`), `gymSearch.json` (`chains`), `machineUi.test.tsx` in both clients.

---

<!-- PL -->

# ADR 163 — Sieci mają jedną pisownię, a maszyna z jednego oddziału jest proponowana w innych

Uzupełnia [ADR 018](018-gyms-list-and-workout-link.md) i [ADR 155](155-same-machine-at-another-branch.md).

## Kontekst

Właściciel chce pełnej listy siłowni, spójnej markami, żeby w innym oddziale aplikacja mogła powiedzieć: tak robiłeś w innej siłowni tej sieci, to pewnie ta sama maszyna. Na mapie OpenStreetMap brakowało wielu klubów (było 168 z około 275 klubów Zdrofitu), jedna sieć była zapisana na kilka sposobów, a część klubów zmieniła właściciela. Pytanie z ADR 155 działało tylko wtedy, gdy zwykła maszyna była w innym oddziale, a maszyny z nazwą nie dało się wybrać gdzie indziej.

## Decyzja

1. **Kluby dużych sieci pochodzą z ich własnych publicznych stron:** Zdrofit, Well Fitness, 36 Minut, Just GYM, CityFit, RMG GYM i Calypso. Zostają tylko nazwa, adres, współrzędne i adres strony, w `chain-clubs.json`. Strony, która zabrania automatycznego czytania, nie czytamy: Xtreme Fitness Gyms zostaje z mapy.
2. **Klub, który jest już na mapie, zachowuje klucz,** więc powiązane treningi zostają powiązane: ta sama sieć w pobliżu albo klub przejęty przez sieć pod tym samym adresem (Fabryka Formy przez Zdrofit, Smart Gym przez Well Fitness). Klub, którego nie ma na mapie, dostaje w `osmId` klucz `chain/<page>`.
3. **Każda sieć ma jedną pisownię** (`CHAINS` w `gyms-osm.ts`), a po niej galerię albo dzielnicę: „Zdrofit Arkadia”. Kluby z jednego miasta, które nadal miałyby tę samą nazwę, dostają ulicę: „Zdrofit, Pawia 5”, bo trening pokazuje samą nazwę. Klienci rozpoznają te same sieci po nazwie; kolumny na to nadal nie ma.
4. **„Ta sama maszyna?” pyta też o maszynę z nazwą** z innego oddziału, także gdy zwykła siłownia jest z innej sieci. „Tak” ustawia ćwiczenie na dokładnie tej maszynie, więc historia, podpowiedzi i rekordy są wspólne, a wybór jest pamiętany w tym oddziale.
5. **„Na której maszynie?” pokazuje maszyny z nazwą z innych oddziałów** po maszynach tej siłowni.

## Rozważone alternatywy

- Kolumna z marką: mówi to już nazwa, a siłownie dodane przez ludzi by jej nie miały.
- Łączenie maszyn sieci bez pytania: oddziały nie zawsze mają te same.
- Google Maps jako źródło: regulamin zabrania trzymania takiej listy.

## Konsekwencje

- Zwykłej maszyny oddziału, który nie jest tym głównym, nadal nie da się połączyć; wystarczy nadać jej nazwę.
- Kluby sieci starzeją się tak jak mapa; zostały odczytane ręcznie 2026-12-30.
- Siłownia, która zniknęła ze źródeł, zostaje w bazie, bo import nigdy nie usuwa.
- Import zapisuje swoją nazwę, adres i miejsce na zmianie zrobionej w panelu administratora w tym samym wierszu.
- **Zabezpieczenie:** `gyms-osm.test.ts` (nazwy, przejęte kluby, te same sieci co w klientach), `machineSetups.json` (`chain`), `machineRatio.json` (`lastSetup`), `gymSearch.json` (`chains`), `machineUi.test.tsx` w obu klientach.
