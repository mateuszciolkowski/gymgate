---
paths: [frontend/src/utils/weightUnit.ts, mobile/src/domain/weightUnit.ts, frontend/src/utils/weightUnitStore.ts, mobile/src/features/settings/weightUnitStore.ts, frontend/src/features/workouts/components/workout-detail/SetEditor.tsx, mobile/src/features/workouts/SetEditor.tsx, mobile/src/domain/validation.ts, shared/parity/weightUnit.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-22
---

# ADR-085 – Pounds on the Machines the User Picks, Storage in kg

## Context

Some machines have stacks marked in pounds. The owner wants to pick lb for such a machine while training, have the weight converted, and get suggestions that fit it. Every weight in the database, the statistics and installed app builds is in kg.

## Decision

1. A set is always saved in kg with two decimals. The unit only changes how a set is typed and shown during a workout. History, records, statistics and finished workouts are in kg.
2. "kg | lb" is in the set editor. The device remembers the choice for the named machine, or for the exercise in that gym when no machine is named. It is not synced, like the weight step.
3. On a switch a typed number keeps its digits (the user read them off the stack); any other weight is converted. A set saved untouched keeps its exact kg.
4. −/+ steps are 2.5, 5 or 10 lb for the 1, 2.5 or 5 kg setting. "Jak ostatnio", "Sugerowane" and "Dziś spróbuj" are rounded to a step the machine has, and the shown value is the saved one.
5. A first set about 2.2 times heavier than last time adds "Ta sama, ale to były funty (lb)" to the question about the machine. It converts that set and remembers lb.
6. The app no longer requires 0.5 kg steps (OQ-4): 135 lb is 61.23 kg.

## Alternatives considered

- A unit column on the set or the machine: a migration, sync changes and a new operation, and old app builds would ignore it. It can be added later without changing the stored weights.
- One lb switch for the whole app: gyms mix both kinds of machines.
- Guessing lb for the other machines of the gym: a wrong guess silently saves wrong weights.

## Consequences

- The phone and the browser each remember their own units.
- An app build from before this change shows such a set in kg, but refuses to save an edit of it until its weight is a multiple of 0.5 kg.
- **Guardrail:** fixtures `shared/parity/weightUnit.json` and `shared/parity/setValidation.json`, `weightUnitUi.test.tsx` in both clients.

---

<!-- PL -->

# ADR-085 – Funty na wybranych maszynach, zapis w kg

## Kontekst

Część maszyn ma stosy opisane w funtach. Właściciel chce w trakcie treningu wybrać dla takiej maszyny lb, mieć ciężar przeliczony i dostawać pasujące do niej sugestie. Wszystkie ciężary w bazie, statystykach i zainstalowanych wersjach apki są w kg.

## Decyzja

1. Seria zawsze zapisuje się w kg z dwoma miejscami po przecinku. Jednostka zmienia tylko to, jak serię się wpisuje i pokazuje w trakcie treningu. Historia, rekordy, statystyki i zakończone treningi są w kg.
2. „kg | lb” jest w edytorze serii. Urządzenie pamięta wybór dla nazwanej maszyny, a gdy jej nie ma, dla ćwiczenia w tej siłowni. Wybór się nie synchronizuje, tak jak skok ciężaru.
3. Przy zmianie jednostki wpisana liczba zostaje (użytkownik odczytał ją ze stosu), a każdy inny ciężar jest przeliczany. Seria zapisana bez zmian zachowuje dokładne kg.
4. −/+ zmieniają o 2,5, 5 albo 10 lb przy ustawieniu 1, 2,5 albo 5 kg. „Jak ostatnio”, „Sugerowane” i „Dziś spróbuj” są zaokrąglone do skoku, który maszyna ma, a pokazana wartość jest tą zapisywaną.
5. Pierwsza seria ok. 2,2 raza cięższa niż ostatnio dodaje do pytania o maszynę „Ta sama, ale to były funty (lb)”. Przelicza to tę serię i zapamiętuje lb.
6. Apka nie wymaga już kroku 0,5 kg (OQ-4): 135 lb to 61,23 kg.

## Rozważane alternatywy

- Kolumna z jednostką przy serii albo maszynie: migracja, zmiany w synchronizacji i nowa operacja, a stare wersje apki by ją pomijały. Można ją dodać później bez zmiany zapisanych ciężarów.
- Jeden przełącznik lb na całą aplikację: siłownie mają oba rodzaje maszyn.
- Zgadywanie lb dla pozostałych maszyn w siłowni: błędne zgadnięcie po cichu zapisuje złe ciężary.

## Konsekwencje

- Telefon i przeglądarka pamiętają jednostki osobno.
- Wersja apki sprzed tej zmiany pokazuje taką serię w kg, ale nie zapisze jej poprawki, dopóki ciężar nie będzie wielokrotnością 0,5 kg.
- **Zabezpieczenie:** fixture `shared/parity/weightUnit.json` i `shared/parity/setValidation.json`, `weightUnitUi.test.tsx` w obu klientach.
