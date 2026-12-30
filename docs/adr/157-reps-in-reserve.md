---
paths: [backend/prisma/schema.prisma, frontend/src/utils/progression.ts, frontend/src/features/workouts/components/workout-detail/ReservePicker.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, mobile/src/domain/progression.ts, mobile/src/features/workouts/ReservePicker.tsx, mobile/src/features/workouts/WorkoutItemCard.tsx, mobile/src/db/schema.ts, shared/parity/progression.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 157 — Repetitions in Reserve, Asked After a Set, Off by Default

Adds to [ADR 114](114-suggestions-only-when-clear.md) and [ADR 134](134-three-full-sets-earn-more-weight.md), which left effort for a separate optional feature.

## Context

The hints do not know whether 8 repetitions were light or the last possible ones (#590). The owner wants the user to be able to say it, as an option that is off by default.

## Decision

1. **A switch "Zapas powtórzeń"** in Ustawienia → "Podpowiedzi i przerwa", off by default, on the device.
2. **When it is on, the app asks after a saved set** "Ile powtórzeń jeszcze by weszło?": 0, 1, 2, 3, 4+ or "Pomiń". It asks about the newest set only and never blocks the next one. Most sets are saved with one tap, so a field in the editor alone would rarely be filled in.
3. **After the last planned set** the next exercise opens once the question is answered or skipped, because the last set says the most.
4. **The answer is stored with the set** (`repsInReserve`, 0 to 4, null = not said), shown as "zapas 2", and can be changed or taken back by editing the set, also with the option off.
5. **The hints use the lowest answer among the heaviest sets of the last workout:**
   - 2 or more left: the top of the range once, in any number of sets, is enough for more weight; below the top, one rep more after one workout.
   - 0 left: three full sets are not enough at once, they need the second workout; a plateau does not raise the weight.
   - 1 left or no answer: the rules stay as they were.

## Alternatives considered

- A field in the panel for typing a set: skipped by "Powtórz" and "Spróbuj".
- A question once per exercise: less tapping, but it would not say which weight it is about.
- Raising the weight by more than one step when 4+ are left: people are off by about one repetition (Halperin 2022), so one step at a time.

## Consequences

- One tap more per set for those who switch it on.
- An app that was not updated does not show the answer, but keeps it when it edits the set.
- The CSV, the coach's view and the share link do not have it.
- **Guardrail:** `shared/parity/progression.json`, `repsInReserve.itest.ts`, `ReserveSet.test.tsx` (PWA), `reserveSet.test.tsx` (app).

<!-- PL -->

# ADR 157 — Zapas powtórzeń, pytanie po serii, domyślnie wyłączone

Uzupełnia [ADR 114](114-suggestions-only-when-clear.md) i [ADR 134](134-three-full-sets-earn-more-weight.md), które zostawiły wysiłek na osobną, opcjonalną funkcję.

## Kontekst

Podpowiedzi nie wiedzą, czy 8 powtórzeń było lekkie, czy ostatnie możliwe (#590). Właściciel chce, żeby można było to zaznaczyć, jako opcja domyślnie wyłączona.

## Decyzja

1. **Przełącznik „Zapas powtórzeń”** w Ustawieniach → „Podpowiedzi i przerwa”, domyślnie wyłączony, na urządzeniu.
2. **Gdy jest włączony, aplikacja pyta po zapisanej serii** „Ile powtórzeń jeszcze by weszło?”: 0, 1, 2, 3, 4+ albo „Pomiń”. Pyta tylko o najnowszą serię i nigdy nie blokuje następnej. Większość serii zapisuje się jednym dotknięciem, więc samo pole w edytorze rzadko byłoby wypełniane.
3. **Po ostatniej zaplanowanej serii** następne ćwiczenie otwiera się po odpowiedzi albo pominięciu, bo ostatnia seria mówi najwięcej.
4. **Odpowiedź zapisuje się przy serii** (`repsInReserve`, od 0 do 4, null = brak), widać ją jako „zapas 2”, a zmienić lub cofnąć można ją w edycji serii, także przy wyłączonej opcji.
5. **Podpowiedzi biorą najniższą odpowiedź z najcięższych serii ostatniego treningu:**
   - 2 lub więcej w zapasie: wystarczy raz góra zakresu, w dowolnej liczbie serii, żeby dołożyć ciężar; poniżej góry jedno powtórzenie więcej już po jednym treningu.
   - 0 w zapasie: trzy pełne serie nie wystarczą od razu, potrzebny jest drugi trening; zastój nie podnosi ciężaru.
   - 1 w zapasie albo brak odpowiedzi: zasady jak dotąd.

## Rozważone alternatywy

- Pole w panelu wpisywania serii: omijają je „Powtórz” i „Spróbuj”.
- Jedno pytanie na ćwiczenie: mniej dotykania, ale nie wiadomo, którego ciężaru dotyczy.
- Dołożenie więcej niż jednego kroku przy 4+: ludzie mylą się o około jedno powtórzenie (Halperin 2022), więc krok po kroku.

## Konsekwencje

- Jedno dotknięcie więcej przy serii u osób, które to włączą.
- Niezaktualizowana apka nie pokazuje odpowiedzi, ale zachowuje ją przy edycji serii.
- Nie ma jej w CSV, w widoku trenera ani w linku do treningu.
- **Zabezpieczenie:** `shared/parity/progression.json`, `repsInReserve.itest.ts`, `ReserveSet.test.tsx` (PWA), `reserveSet.test.tsx` (apka).
