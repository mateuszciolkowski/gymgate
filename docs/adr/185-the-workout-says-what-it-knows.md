---
paths: [frontend/src/utils/doubtfulSet.ts, mobile/src/domain/doubtfulSet.ts, frontend/src/utils/previousSets.ts, mobile/src/domain/previousSets.ts, frontend/src/components/app/RunningWorkoutDialog.tsx, mobile/src/features/workouts/RunningWorkoutDialog.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 185 — The Workout Says the Plan, the Last Time and a Likely Mistake

## Context

The audit of 2027-01-02 found four gaps on the workout screen. The card did not say how many repetitions are planned. The result of the same set in the last workout was two taps away. A slipped digit (600 kg) was saved without a word and steered the advice for weeks. "Zacznij" on another day opened the running workout silently, so sets landed in the wrong one. The owner chose each answer.

## Decision

1. The open exercise of a workout in progress says "1 z 3 serii · 6-8 powt." until the planned sets are done. Timed exercises do not.
2. The next set says what the same set was: "Seria 2 z 3 · ostatnio 92,5 kg × 7", also with the suggestions off. "Last" means before this workout's date. It is left out where the line below already lists that workout.
3. A set is always saved. One over 1.5 times the best recent one, by at least 10 kg or 10 repetitions, gets a quiet line "600 kg? Ostatnio 60 kg. Popraw" and no "Rekord" mark. On a machine the limit is 3 times, because another machine is the likelier reason (ADR 169). A second set like it silences the line.
4. A result that far above both the session before and the one after is left out of the advice and of the note about a drop. The history and the records keep it.
5. Starting another day while a workout runs asks: back to it, or finish it and start the other. A running one without a set is deleted. The same day is simply opened. The big button of the active plan reads "Wróć do treningu".

## Alternatives

- Asking before the save: one more tap in the middle of a set, for everyone.
- Ignoring every outlier, the newest one too: a real jump would be hidden. One more session decides.

## Consequences

- The rules are in `doubtfulSet.ts` in both clients, with the fixture `shared/parity/doubtfulSet.json`.
- A mistake nobody corrects still counts as a record.

---

<!-- PL -->

# ADR 185 — Trening mówi, jaki jest plan, jak było ostatnio i gdzie jest pewnie pomyłka

## Kontekst

Audyt z 2027-01-02 znalazł cztery braki na ekranie treningu. Karta nie mówiła, ile powtórzeń jest w planie. Wynik tej samej serii z ostatniego treningu był o dwa stuknięcia dalej. Pomyłka w cyfrze (600 kg) zapisywała się bez słowa i przez tygodnie psuła podpowiedzi. „Zacznij” przy innym dniu po cichu otwierało trwający trening, więc serie trafiały nie tam. Każdą odpowiedź wybrał właściciel.

## Decyzja

1. Otwarte ćwiczenie trwającego treningu mówi „1 z 3 serii · 6-8 powt.”, dopóki planowane serie nie są zrobione. Ćwiczenia na czas tego nie mają.
2. Następna seria mówi, jaka była ta sama seria: „Seria 2 z 3 · ostatnio 92,5 kg × 7”, także przy wyłączonych podpowiedziach. „Ostatnio” znaczy przed datą tego treningu. Nie ma jej tam, gdzie linijka niżej już wymienia tamten trening.
3. Seria zawsze się zapisuje. Gdy jest ponad 1,5 raza większa od najlepszej z ostatnich, o co najmniej 10 kg albo 10 powtórzeń, dostaje cichą linijkę „600 kg? Ostatnio 60 kg. Popraw” i nie ma znaczka „Rekord”. Na maszynie granica to 3 razy, bo bardziej prawdopodobna jest inna maszyna (ADR 169). Druga podobna seria ucisza linijkę.
4. Wynik tak odstający od treningu przed i po nim nie liczy się w podpowiedziach ani w notatce o spadku. W historii i rekordach zostaje.
5. Zaczęcie innego dnia w czasie treningu pyta: wrócić czy zakończyć i zacząć nowy. Trwający trening bez serii jest usuwany. Ten sam dzień po prostu się otwiera. Duży przycisk aktywnego planu to wtedy „Wróć do treningu”.

## Alternatywy

- Pytanie przed zapisem: jedno stuknięcie więcej w środku serii, dla wszystkich.
- Pomijanie każdego odstającego wyniku, także najnowszego: ukryłoby prawdziwy skok. Rozstrzyga kolejny trening.

## Konsekwencje

- Zasady są w `doubtfulSet.ts` w obu klientach, z przykładami w `shared/parity/doubtfulSet.json`.
- Pomyłka, której nikt nie poprawi, nadal liczy się jako rekord.
