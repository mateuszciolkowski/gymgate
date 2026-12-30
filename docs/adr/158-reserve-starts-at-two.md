---
paths: [backend/prisma/schema.prisma, frontend/src/utils/progression.ts, frontend/src/features/workouts/components/workout-detail/SetRowEditable.tsx, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, mobile/src/domain/progression.ts, mobile/src/features/workouts/SetRow.tsx, mobile/src/features/workouts/WorkoutItemCard.tsx, mobile/src/db/schema.ts, shared/parity/progression.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 158 — The Reserve Starts at 2 and Is Changed on the Set

Supersedes points 2, 3 and 5 of [ADR 157](157-reps-in-reserve.md).

## Context

A question after every set is one more tap each time. The owner chose, from four mockups, a reserve filled in with 2 that is changed only when it was different.

## Decision

1. **With the option on, a new set is saved with a reserve of 2** (`USUAL_RESERVE`), also from the lock screen. Nothing pops up and the last planned set opens the next exercise at once.
2. **"zapas 2" on the set is a button.** It opens 0, 1, 2, 3, 4+ under the set; the editor of the set does not have it. It always stands under "Seria N" and "Rekord" under the result, so nothing moves with the width or the theme. A set saved before the option was on shows "zapas ?" in a workout in progress.
3. **2 changes nothing in the hints,** because nobody may have looked at it. 3 or more left in every rated working set makes one workout enough; 0 still waits for the second one.

The option stays off by default and on the device.

## Alternatives considered

- Minus and plus under "Powtórz": one more row at every set.
- The question with 2 already chosen: the most visible, but it takes the most room.
- One question per exercise: a tap that cannot be skipped at the end.
- Not storing the 2: a set without an answer and a set with the usual reserve would look the same later.

## Consequences

- A stored 2 can mean "2 left" or "not changed"; nothing may treat it as a sure answer.
- A reserve can be changed but not removed in the interface.
- `POST` of a set and `set.add` in sync accept `repsInReserve`.
- **Guardrail:** `shared/parity/progression.json`, `repsInReserve.itest.ts`, `ReserveSet.test.tsx` (PWA), `reserveSet.test.tsx` (app).

<!-- PL -->

# ADR 158 — Zapas zaczyna od 2, a zmienia się go przy serii

Zastępuje punkty 2, 3 i 5 z [ADR 157](157-reps-in-reserve.md).

## Kontekst

Pytanie po każdej serii to za każdym razem jedno dotknięcie więcej. Właściciel wybrał z czterech makiet zapas wpisany jako 2, który zmienia się tylko wtedy, gdy było inaczej.

## Decyzja

1. **Przy włączonej opcji nowa seria zapisuje się z zapasem 2** (`USUAL_RESERVE`), także z ekranu blokady. Nic nie wyskakuje, a ostatnia zaplanowana seria od razu otwiera następne ćwiczenie.
2. **„zapas 2” przy serii to przycisk.** Rozwija pod serią 0, 1, 2, 3, 4+; w edytorze serii go nie ma. Zawsze stoi pod „Seria N”, a „Rekord” pod wynikiem, więc nic się nie przesuwa z szerokością ani motywem. Seria zapisana przed włączeniem opcji pokazuje w trwającym treningu „zapas ?”.
3. **2 niczego nie zmienia w podpowiedziach,** bo mogło zostać bez spojrzenia. 3 lub więcej w każdej ocenionej roboczej serii sprawia, że wystarcza jeden trening; 0 nadal czeka na drugi.

Opcja zostaje domyślnie wyłączona i na urządzeniu.

## Rozważone alternatywy

- Minus i plus pod „Powtórz”: dodatkowy wiersz przy każdej serii.
- Pytanie z zaznaczoną dwójką: najbardziej widoczne, ale zajmuje najwięcej miejsca.
- Jedno pytanie na ćwiczenie: na końcu dotknięcie, którego nie da się pominąć.
- Niezapisywanie dwójki: seria bez odpowiedzi i seria ze zwykłym zapasem wyglądałyby później tak samo.

## Konsekwencje

- Zapisane 2 może znaczyć „zostały 2” albo „nie zmieniono”; nic nie może traktować tego jako pewnej odpowiedzi.
- Zapas można w aplikacji zmienić, ale nie usunąć.
- `POST` serii i `set.add` w synchronizacji przyjmują `repsInReserve`.
- **Zabezpieczenie:** `shared/parity/progression.json`, `repsInReserve.itest.ts`, `ReserveSet.test.tsx` (PWA), `reserveSet.test.tsx` (apka).
