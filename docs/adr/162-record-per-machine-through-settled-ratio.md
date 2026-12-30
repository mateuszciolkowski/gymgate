---
paths: [frontend/src/utils/workoutSummary.ts, frontend/src/utils/machineRatio.ts, frontend/src/utils/recordPlaceStore.ts, mobile/src/domain/workoutSummary.ts, mobile/src/domain/machineRatio.ts, mobile/src/features/workouts/machineContext.ts, backend/src/modules/share/records.ts, shared/parity/workoutRecords.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 162 — A Record on a Machine Is Judged Per Machine and Through a Settled Ratio

Adds to [ADR 035](035-gym-machines-ratio-on-device.md), [ADR 093](093-history-by-weeks-with-goal-and-records.md) and [ADR 114](114-suggestions-only-when-clear.md).

## Context

Records compared kilograms of every gym. A lighter machine elsewhere gave a false "Rekord", and that number then hid real progress at home. The owner wants the ratio between machines used, but only once it has settled after several workouts.

## Decision

For an exercise on machines (`MACHINE`, `PLATE_LOADED`, `CABLE`) a set is a record when:

1. **It beats every earlier set on the same machine**, by weight and then reps. "Same as usual" (ADR 035) counts with the usual machine.
2. **The machine has settled:** the first machine of the exercise counts from the second workout, as always; any other only after 3 earlier workouts on it.
3. **No other machine has a clearly better result:** when the ratios of both machines are sure, the estimated 1RM there, converted, may not be higher by more than the margins of the ratios and the normal swing of a session.

Free weights, bodyweight and timed exercises keep one list of results: a kilogram is the same in every gym. The rule is one function, `workoutRecords`, used by the set in progress, the summary, the history, the shared picture and the public page. The ratio is counted from the whole history of the exercise, so a later workout can change an old record.

## Alternatives considered

- Only records per gym: simple, but a result at home would be a record although the other gym showed more.
- Only converted results: until the ratio is sure there would be no records at all, also at home.
- The server asking the clients for the records: the public page would need a new column and a way to fill it for old workouts.

## Consequences

- Some old "Rekord" marks disappear and some appear.
- The summary now compares with earlier workouts only, like the history, also when an old workout is shared.
- The server has a third copy of the rule and the ratio, in `records.ts`.
- **Guardrail:** `shared/parity/workoutRecords.json`, run by both clients and the server; `recordSet.json`, `summaryRecords.json`, `share.itest.ts`.

---

<!-- PL -->

# ADR 162 — Rekord na maszynie liczy się osobno dla maszyny i przez ustalony przelicznik

Uzupełnia [ADR 035](035-gym-machines-ratio-on-device.md), [ADR 093](093-history-by-weeks-with-goal-and-records.md) i [ADR 114](114-suggestions-only-when-clear.md).

## Kontekst

Rekordy porównywały kilogramy z każdej siłowni. Lżejsza maszyna gdzie indziej dawała fałszywy „Rekord”, a ta liczba zasłaniała potem prawdziwy postęp u siebie. Właściciel chce korzystać z przelicznika między maszynami, ale dopiero gdy ustali się po kilku treningach.

## Decyzja

W ćwiczeniu na maszynach (`MACHINE`, `PLATE_LOADED`, `CABLE`) seria jest rekordem, gdy:

1. **Bije każdą wcześniejszą serię na tej samej maszynie**, najpierw ciężarem, potem powtórzeniami. „Jak zwykle” (ADR 035) liczy się razem ze zwykłą maszyną.
2. **Maszyna jest już znana:** pierwsza maszyna ćwiczenia liczy się od drugiego treningu, jak zawsze; każda inna dopiero po 3 wcześniejszych treningach na niej.
3. **Żadna inna maszyna nie ma wyraźnie lepszego wyniku:** gdy przeliczniki obu maszyn są pewne, szacowany 1RM stamtąd po przeliczeniu nie może być wyższy o więcej niż niepewność przeliczników i zwykłe wahanie treningu.

Wolne ciężary, ćwiczenia z ciężarem ciała i na czas mają nadal jedną listę wyników: kilogram jest wszędzie taki sam. Reguła to jedna funkcja, `workoutRecords`, której używa seria w trakcie treningu, podsumowanie, historia, udostępniane zdjęcie i publiczna strona. Przelicznik liczy się z całej historii ćwiczenia, więc późniejszy trening może zmienić stary rekord.

## Rozważone alternatywy

- Tylko rekordy osobno dla siłowni: proste, ale wynik u siebie byłby rekordem, choć druga siłownia pokazała więcej.
- Tylko wyniki przeliczone: póki przelicznik nie jest pewny, nie byłoby rekordów wcale, także u siebie.
- Serwer pytający klientów o rekordy: publiczna strona potrzebowałaby nowej kolumny i sposobu na uzupełnienie jej dla starych treningów.

## Konsekwencje

- Część starych oznaczeń „Rekord” zniknie, a część się pojawi.
- Podsumowanie porównuje teraz tylko z wcześniejszymi treningami, tak jak historia, także przy udostępnianiu starego treningu.
- Serwer ma trzecią kopię reguły i przelicznika, w `records.ts`.
- **Zabezpieczenie:** `shared/parity/workoutRecords.json`, uruchamiane przez oba klienty i serwer; `recordSet.json`, `summaryRecords.json`, `share.itest.ts`.
