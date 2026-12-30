---
paths: [shared/parity/progressTip.json, frontend/src/utils/progressTip.ts, mobile/src/domain/progressTip.ts, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, mobile/src/features/workouts/WorkoutItemCard.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 147 — A Wrong Weight on a New Machine Is Corrected in the Next Set

Adds to: [ADR 114](114-suggestions-only-when-clear.md), which rejected weights from a 1RM formula in general.

## Context

At another gym the first weight is a guess, also after "Przelicz". When it gave far too many or too few reps, the card offered only "Powtórz" with the same wrong weight (#659). The advice from history says nothing there, because this machine has no history yet.

## Decision

1. **Only in the first workout on such a machine**: the card had a hint for another machine (no own result there in the last 28 days). Elsewhere nothing changes.
2. **Only when the last set was clearly off**: 3 or more reps above the range, or 2 or more below it. One bad set within that is normal.
3. The new weight comes from that set itself: the weight that should give the top of the range (Epley, at most 20 reps counted), rounded down to the user's step. The goal shown is the middle of the range, so there are reps to spare for tiredness.
4. The card says "Poszło lekko, możesz dołożyć" with "Spróbuj", or "Tu jest ciężej, weź mniej" with "Lżej". "Powtórz" stays, nothing is pre-selected.
5. It follows the switches: suggestions off, or this exercise muted, means silence; "Więcej ciężaru" and "Lżej po słabszym treningu" each cover their side.

## The analysis afterwards

- The heaviest sets of a workout decide about progress, so a light first set does not lower the result.
- A first set that was too heavy does: the next workout is compared with it. The assistant then stays silent, because the earlier result was below the range, and does not call the workout weaker.
- The ratio between machines pairs sets with similar reps, so such a set gives only a rough ratio.

## Alternative considered

Correcting in every workout: with a history the last results say more than one set, and a warm-up would look like a mistake.

## Consequences

- **Guardrail:** `progressTip.json` (`newMachine`) in both parity suites, `machineUi.test.tsx` in both clients.

<!-- PL -->

# ADR 147 — Zły ciężar na nowej maszynie poprawiamy w następnej serii

Uzupełnia: [ADR 114](114-suggestions-only-when-clear.md), który ogólnie odrzucił ciężary liczone ze wzoru na 1RM.

## Kontekst

Na innej siłowni pierwszy ciężar jest strzałem, także po „Przelicz”. Gdy wyszło dużo za dużo albo za mało powtórzeń, karta proponowała tylko „Powtórz” z tym samym złym ciężarem (#659). Podpowiedzi z historii tam milczą, bo ta maszyna nie ma jeszcze historii.

## Decyzja

1. **Tylko w pierwszym treningu na takiej maszynie**: karta miała podpowiedź dla innej maszyny (brak własnego wyniku na niej w ostatnich 28 dniach). Gdzie indziej nic się nie zmienia.
2. **Tylko gdy ostatnia seria wyraźnie nie trafiła**: 3 lub więcej powtórzeń ponad zakres albo 2 lub więcej poniżej. Mniejsza różnica jest normalna.
3. Nowy ciężar wynika z samej tej serii: taki, który powinien dać górę zakresu (Epley, liczymy najwyżej 20 powtórzeń), zaokrąglony w dół do kroku użytkownika. Cel to środek zakresu, więc zostaje zapas na zmęczenie.
4. Karta mówi „Poszło lekko, możesz dołożyć” i daje „Spróbuj” albo „Tu jest ciężej, weź mniej” i daje „Lżej”. „Powtórz” zostaje, nic nie jest zaznaczone z góry.
5. Słucha przełączników: wyłączone podpowiedzi albo wyciszone ćwiczenie to cisza, a „Więcej ciężaru” i „Lżej po słabszym treningu” odpowiadają każdy za swoją stronę.

## Co potem z analizą

- O postępie decydują najcięższe serie treningu, więc zbyt lekka pierwsza seria nie obniża wyniku.
- Zbyt ciężka pierwsza seria już tak: następny trening jest z nią porównywany. Asystent wtedy milczy, bo tamten wynik był poniżej zakresu, i nie nazywa treningu słabszym.
- Przełożenie między maszynami porównuje serie o podobnej liczbie powtórzeń, więc taka seria daje tylko przybliżone przełożenie.

## Rozważana alternatywa

Poprawianie w każdym treningu: gdy jest historia, ostatnie wyniki mówią więcej niż jedna seria, a rozgrzewka wyglądałaby jak pomyłka.

## Konsekwencje

- **Zabezpieczenie:** `progressTip.json` (`newMachine`) w obu zestawach parity, `machineUi.test.tsx` w obu klientach.
