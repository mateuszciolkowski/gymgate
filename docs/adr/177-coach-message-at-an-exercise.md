---
paths: [backend/src/modules/coach/clientTips.service.ts, frontend/src/utils/coachTip.ts, frontend/src/features/coach/ClientTip.tsx, frontend/src/features/workouts/components/workout-detail/CoachNote.tsx, mobile/src/domain/coachTip.ts, mobile/src/features/coach/ClientTip.tsx, mobile/src/features/workouts/CoachNote.tsx, shared/parity/coachTip.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 177 — A Coach's Message at an Exercise, for the Next Workout

Extends [ADR 074](074-coach-and-trainees.md) and [ADR 174](174-coach-and-admin-change-settings.md). The second button of [ADR 101](101-repeat-or-try-before-a-set.md) can come from the coach.

## Context

The owner wants a coach to suggest a heavier weight or more repetitions for one time, before the assistant's own hint, and to write something to the trainee at an exercise (#720). The note is not a permanent one: the coach writes what they want to pass on. The suggested weight should look like any other hint; only the note says it is from the coach.

## Decision

1. **One message per exercise**: a weight, a number of repetitions, own words (up to 500 characters), any of them. A new message takes the place of the last; the coach can take it back.
2. **It is for the next workout with that exercise**, all its sets. The first finished workout, started after the message came, with a working set of the exercise uses it up. Words go away the same way as a suggestion.
3. **Clients tell this from the workouts; nothing is written when it is used.** So it works offline, needs no sync operation, and a reopened or deleted workout brings the message back.
4. **The coach comes before the assistant.** With a suggested weight or repetitions the button is the usual "Spróbuj +2,5 kg", also for a lighter set, with "Ostatnio 60 kg × 8, 8, 8" above it before the first set, and the assistant says nothing of its own at this exercise, also on Start. It shows with hints off too. Only the words are signed: "Uwaga od trenera". Words alone leave the assistant as it is. What the coach left out comes from the last set.
5. It is kept in `users.coachTips` and goes to both clients in the profile. The end of the cooperation removes it.
6. The coach writes it on the exercise in "Postępy": the button "Dodaj sugestię podopiecznemu" near the top opens a short window (weight, repetitions, an optional note), and once sent, what waits stands in place of the button. The choices of the chart and the order of the workouts are behind one button, "Filtruj", so the screen is not crowded. The admin does not have it.

## Alternatives considered

- "Trener sugeruje…" and a button "Od trenera": the owner wants the weight to look like an ordinary hint.
- The form always open under the chart: hard to find and long.
- A table with a status: a write at the end of every workout, also offline, for something the workouts already say.
- The note kept until the coach removes it: the owner said it is not a permanent note.
- A card on Start about the message: not asked for; it waits where it is needed.

## Consequences

- A message sent during a workout that already has the exercise can show in that one and once more in the next.
- The coach can write only at exercises the trainee has done: "Postępy" lists no others.
- At an exercise the trainee measures in time only the words show: a weight and repetitions have no place in a set for time.
- Installed apps without this version do not show the message, and the coach is not told.
- **Guardrail:** `shared/parity/coachTip.json`, `clientTips.itest.ts`, `clientTip.test.tsx`, `coachTips.test.tsx`, `WorkoutItemCard.test.tsx` in both clients.

---

<!-- PL -->

# ADR 177 — Wiadomość trenera przy ćwiczeniu, na następny trening

Rozszerza [ADR 074](074-coach-and-trainees.md) i [ADR 174](174-coach-and-admin-change-settings.md). Drugi przycisk z [ADR 101](101-repeat-or-try-before-a-set.md) może pochodzić od trenera.

## Kontekst

Właściciel chce, żeby trener mógł jednorazowo zasugerować większy ciężar albo więcej powtórzeń, przed podpowiedzią asystenta, i napisać coś podopiecznemu przy ćwiczeniu (#720). Uwaga nie jest stała: trener pisze, co chce przekazać. Sugerowany ciężar ma wyglądać jak każda podpowiedź; tylko uwaga mówi, że jest od trenera.

## Decyzja

1. **Jedna wiadomość na ćwiczenie**: ciężar, liczba powtórzeń, własne słowa (do 500 znaków), dowolne z nich. Nowa zastępuje poprzednią; trener może ją cofnąć.
2. **Jest na następny trening z tym ćwiczeniem**, na wszystkie jego serie. Wykorzystuje ją pierwszy zakończony trening, zaczęty po wysłaniu, z serią roboczą tego ćwiczenia. Słowa znikają tak samo jak sugestia.
3. **Klienty poznają to po treningach; przy wykorzystaniu nic się nie zapisuje.** Dzięki temu działa offline, nie wymaga operacji synchronizacji, a trening otwarty ponownie albo usunięty przywraca wiadomość.
4. **Trener jest przed asystentem.** Przy sugerowanym ciężarze albo powtórzeniach przycisk to zwykłe „Spróbuj +2,5 kg”, także przy lżejszej serii, przed pierwszą serią z linią „Ostatnio 60 kg × 8, 8, 8”, a asystent nie dodaje tu nic od siebie, także na Starcie. Widać to też przy wyłączonych podpowiedziach. Podpisane są tylko słowa: „Uwaga od trenera”. Same słowa nie zmieniają asystenta. Czego trener nie podał, jest z ostatniej serii.
5. Jest w `users.coachTips` i trafia do obu klientów w profilu. Koniec współpracy ją usuwa.
6. Trener pisze ją na ekranie ćwiczenia w „Postępach”: przycisk „Dodaj sugestię podopiecznemu” u góry otwiera krótkie okno (ciężar, powtórzenia, notatka, jeśli chce), a po wysłaniu w miejscu przycisku stoi to, co czeka. Wybory wykresu i kolejność treningów są za jednym przyciskiem „Filtruj”, żeby ekran nie był przeładowany. Admin tego nie ma.

## Rozważane alternatywy

- „Trener sugeruje…” i przycisk „Od trenera”: właściciel chce, żeby ciężar wyglądał jak zwykła podpowiedź.
- Formularz zawsze otwarty pod wykresem: trudny do znalezienia i długi.
- Tabela ze statusem: zapis na koniec każdego treningu, także offline, dla czegoś, co treningi już mówią.
- Uwaga trzymana, aż trener ją usunie: właściciel powiedział, że to nie jest stała uwaga.
- Karta na Starcie o wiadomości: nikt o nią nie prosił; wiadomość czeka tam, gdzie jest potrzebna.

## Konsekwencje

- Wiadomość wysłana w trakcie treningu, w którym to ćwiczenie już jest, może pokazać się w nim i jeszcze raz w następnym.
- Trener pisze tylko przy ćwiczeniach, które podopieczny już robił: „Postępy” innych nie pokazują.
- Przy ćwiczeniu, które podopieczny mierzy czasem, widać tylko słowa: ciężar i powtórzenia nie mają miejsca w serii na czas.
- Zainstalowane aplikacje bez tej wersji nie pokażą wiadomości, a trener się o tym nie dowie.
- **Zabezpieczenie:** `shared/parity/coachTip.json`, `clientTips.itest.ts`, `clientTip.test.tsx`, `coachTips.test.tsx`, `WorkoutItemCard.test.tsx` w obu klientach.
