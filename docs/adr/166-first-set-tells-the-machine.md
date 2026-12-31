---
paths: [frontend/src/utils/machineRatio.ts, mobile/src/domain/machineRatio.ts, frontend/src/utils/machineSetups.ts, mobile/src/domain/machineSetups.ts, frontend/src/utils/readySet.ts, mobile/src/domain/readySet.ts, frontend/src/features/workouts/components/workout-detail/MachineDialog.tsx, mobile/src/features/workouts/MachineDialog.tsx, frontend/src/features/workouts/components/workout-detail/WeightJumpSheet.tsx, mobile/src/features/workouts/WeightJumpSheet.tsx, shared/parity/machineRatio.json, shared/parity/machineSetups.json, shared/parity/readySet.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 166 — A New Machine Opens No Window; the First Set Tells How Heavy It Is

Partly supersedes [ADR 035](035-gym-machines-ratio-on-device.md) (the hint after 28 days, the one-time dialog, what "same as usual" follows). [ADR 155](155-same-machine-at-another-branch.md) stays: at another branch the user sees whether it is the same machine.

## Context

Before the first set on a new machine a window asked how its weights compare with the usual one. Nobody can know that before lifting, and with six exercises at a new gym it came six times. It also came on machines the app knew well, when the last session there was over 28 days ago, and hid the user's own results. A wrong "Tak" put the results of two machines together and could not be corrected where it showed.

## Decision

1. **No window.** On a new machine one line says what the user lifts elsewhere: "Ostatnio w „Dom”: 50 kg". When the ratio is known it adds "tu to ok. 47,5 kg", and the button is "Zacznij od".
2. **Own results win.** A machine with any own session gives no hint, however old the session is.
3. **One question after the first set,** in the card, and only when the ratio is unknown and the result is within 15% of the usual one: "Jest tu tak samo ciężko jak w „Dom”?". A clearly different result is counted apart without a question. The next set does not wait for the answer.
4. **A wrong "Tak" corrects itself:** when the weights turn out far apart, the machine is counted apart, with a message and "Cofnij".
5. **"The same" keeps its meaning:** it points to the usual machine of the day it was said, not to a later favourite.
6. **A ratio is borrowed only from exercises with the same usual machine,** and what is known about a shared station, such as a cable station, helps every exercise on it.
7. **Units and names:** the other weight is shown in the unit of its machine, and a machine for one exercise without a name is called by its gym.

## Alternatives considered

- Offering the weight of the other gym as "Powtórz": one tap would save a weight that may be wrong here (ADR 114 rule 6).
- Never asking: the progress line would break at every change of gym, also between equal machines.

## Consequences

- Without an answer the machine has its own history, and the ratio is still learned from sessions close in time.
- Changing the machine in the middle of an exercise still moves the whole exercise; splitting it is a separate task.
- **Guardrail:** `machineRatio.json` (`stationPriors`, the "same" case), `machineSetups.json` (`newMachineLine`, `asksSame`, `setupPlace`), `readySet.json`, and `machineUi.test.tsx` in both clients.

---

<!-- PL -->

# ADR 166 — Nowa maszyna nie otwiera okna; pierwsza seria mówi, jak jest na niej ciężko

Częściowo zastępuje [ADR 035](035-gym-machines-ratio-on-device.md) (podpowiedź po 28 dniach, jednorazowe okno i to, za czym idzie „tak samo jak zwykle”). [ADR 155](155-same-machine-at-another-branch.md) zostaje: w innym klubie sieci użytkownik widzi, czy to ta sama maszyna.

## Kontekst

Przed pierwszą serią na nowej maszynie okno pytało, jak jej ciężary mają się do zwykłej. Nikt tego nie wie, zanim podniesie ciężar, a przy sześciu ćwiczeniach na nowej siłowni pytanie pojawiało się sześć razy. Pojawiało się też na maszynach dobrze znanych aplikacji, gdy ostatni trening na nich był ponad 28 dni temu, i zasłaniało własne wyniki. Błędne „Tak” łączyło wyniki dwóch maszyn i nie dało się go poprawić tam, gdzie było to widać.

## Decyzja

1. **Bez okna.** Na nowej maszynie jedna linijka mówi, ile użytkownik podnosi gdzie indziej: „Ostatnio w „Dom”: 50 kg”. Gdy przełożenie jest znane, dodaje „tu to ok. 47,5 kg”, a przycisk to „Zacznij od”.
2. **Własne wyniki są ważniejsze.** Maszyna z choć jednym własnym treningiem nie daje podpowiedzi, nawet gdy był dawno.
3. **Jedno pytanie po pierwszej serii,** w karcie, i tylko gdy przełożenie nie jest znane, a wynik różni się od zwykłego najwyżej o 15%: „Jest tu tak samo ciężko jak w „Dom”?”. Wyraźnie inny wynik liczy się osobno bez pytania. Następna seria nie czeka na odpowiedź.
4. **Błędne „Tak” poprawia się samo:** gdy ciężary okazują się mocno inne, maszyna liczy się osobno, z komunikatem i „Cofnij”.
5. **„Tak samo” nie zmienia znaczenia:** wskazuje maszynę, która była zwykła w dniu odpowiedzi, a nie późniejszą ulubioną.
6. **Przełożenie pożyczamy tylko od ćwiczeń z tą samą zwykłą maszyną,** a wiedza o wspólnym sprzęcie, na przykład bramie, pomaga każdemu ćwiczeniu na nim.
7. **Jednostki i nazwy:** drugi ciężar jest pokazany w jednostce swojej maszyny, a maszyna do jednego ćwiczenia bez nazwy nazywa się jak jej siłownia.

## Rozważone alternatywy

- Ciężar z innej siłowni jako „Powtórz”: jedno dotknięcie zapisałoby ciężar, który może tu być zły (ADR 114, punkt 6).
- Brak pytania: linia postępu urywałaby się przy każdej zmianie siłowni, także między takimi samymi maszynami.

## Konsekwencje

- Bez odpowiedzi maszyna ma własną historię, a przełożenie i tak jest liczone z treningów bliskich w czasie.
- Zmiana maszyny w środku ćwiczenia nadal przenosi całe ćwiczenie; podział to osobne zadanie.
- **Strażnik:** `machineRatio.json` (`stationPriors`, przypadek „the same”), `machineSetups.json` (`newMachineLine`, `asksSame`, `setupPlace`), `readySet.json` i `machineUi.test.tsx` w obu klientach.
