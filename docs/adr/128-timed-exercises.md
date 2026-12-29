---
paths: [backend/src/modules/user/timedExercises.ts, backend/src/modules/workout/workout.schema.ts, backend/src/modules/workout/workout.service.ts, backend/src/modules/workout/workout.repository.ts, backend/src/modules/sync/sync.schema.ts, backend/scripts/backfill-timed-exercises.ts, backend/prisma/data/builtinExercises.json, frontend/src/utils/progression.ts, mobile/src/domain/progression.ts, frontend/src/utils/previousSets.ts, mobile/src/domain/previousSets.ts, frontend/src/utils/workoutSummary.ts, mobile/src/domain/workoutSummary.ts, frontend/src/utils/planTime.ts, mobile/src/domain/planTime.ts, frontend/src/features/workouts/components/workout-detail/WorkoutItemCard.tsx, mobile/src/features/workouts/WorkoutItemCard.tsx, frontend/src/utils/timedSets.ts, mobile/src/domain/timedSets.ts, frontend/src/utils/setCount.ts, mobile/src/domain/setCount.ts, frontend/src/features/workouts/components/workout-detail/setCountStore.ts, mobile/src/features/workouts/setCountStore.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 128 — An Exercise Can Be Measured in Time, and Each Set Says Which It Is

Refines ADR 101 (the choices before a set), 114 (suggestions) and 126 (point 1, the time of a set) for timed exercises.

## Context

A plank has no repetitions, yet the app asked for them (#591). The owner wants an exercise measured in repetitions or in time, a counter in the workout with a mark at the time to reach, and the longest time as the record. Installed apps and an open older PWA must keep working on the same data.

## Decision

1. **A set holds repetitions or seconds.** `workout_sets.durationSeconds` (nullable) makes it a timed set, and its `repetitions` are then 0. 0 is honest for an older client: no volume and no repetitions that never happened. The server refuses 0 repetitions without a time, so an older app cannot save an empty copy of such a set.
2. **Old sets stay sets of repetitions.** Nothing is converted, also when the measure changes. An edit keeps the kind of the set. Only an older app that writes repetitions into a timed set turns it into a counted one.
3. **The measure: the person's choice, else the exercise's default.** The default is `exercises.timed` (false). The choice is `users.timedExercises`, `{ [exerciseId]: timed }`; a write carries one exercise and the server merges it, like the body weight (ADR 038), so it is the same on every device. The planned sets and rep ranges live only on the device (ADR 031), so their mechanism did not fit.
4. **The built-in defaults** (Plank, Plank boczny, Hollow body hold, Farmer walk) are in the source file of the seed. An existing database gets them only from `scripts/backfill-timed-exercises.ts`, run by hand, a dry run unless `--commit` (ADR 099). Until then these exercises count repetitions, as before, and everyone can switch them.
5. **The two kinds never mix.** Each set speaks for itself in lists; the measure of the exercise decides what is entered and which record and chart are shown:

| Place | A timed set |
|---|---|
| Record | the longest time; with equal times the heavier one. Weight records and 1RM skip it |
| Chart and history of an exercise | time of the longest set per workout; the other kind stays in the list of sessions. Until the first timed set the old repetitions show |
| `exercise_user_stats`, `/stats/progression` | no weight and no repetitions from it; the workout still counts as done, with its date |
| Suggestions, "Spróbuj", machine ratios, usual reps, notes on Start | skipped, nothing is suggested for time |
| Previous sets | its time ("0:45", "30 kg · 0:45"), only for the same measure |
| Lifted kilograms, volume | adds nothing |
| Number of sets, muscles, planned sets, streak | counts like every set |
| Summary, shared picture, coach, sessions | shown with its time |
| CSV | own column with seconds; data export has the new fields |
| Merging exercises (ADR 123) | sets move as they are; the choice moves, the one made for the right exercise wins |
| Estimated time (ADR 126) | 45 seconds and a minute of rest |
| Supersets, rest | as for every set |

6. **In a workout** a timed exercise has one main button, "Licz czas", and the quiet "Wpisz czas". "Licz czas" first opens the target in the same card: the time of the same set of the last workout, 0:30 the first time, changed by 5 seconds or typed, from 0:05 to 60:00 (owner, after seeing the screens: "you set how much time and only then the start button"). "Start" counts up from 0:00 until "Stop", which saves the time held, not the target, with the last weight. A bar fills towards a mark at the target; past it the counter goes on and shows how much more. A weight of 0 is not shown next to a time.
7. **The counter keeps the moment it started and its target**, on the device, so the background, a reload and another screen do not stop it. One runs at a time. A target not started yet is kept too. "Start" ends the rest, "Licz czas" does not; the timer set by hand (ADR 127) runs beside it. It ends with its workout or exercise, and one forgotten stops at 60:00.

## Alternatives considered

- Seconds in `repetitions` with a flag: older clients would show a record of 45 repetitions and false volume.
- 1 repetition for a timed set: false volume and a false 1RM.
- A separate table for the choice: a new synced entity in three places for a few flags.
- Extra columns for the time record in `exercise_user_stats`: both clients already count records from the workouts.

## Consequences

- An app not yet updated shows a timed set as "0 kg × 0" and its exercises still ask for repetitions. A weighted timed set (Farmer walk) can look like a weight record there until the update.
- After the update the app takes a full copy once, because the older build dropped the new fields.
- **Guardrail:** `backend/src/modules/workout/timedSets.itest.ts`, `backend/src/modules/user/timedExercises.test.ts`, `builtinSnapshot.test.ts`, `shared/parity/timedSets.json` and `setCount.json`, `TimedSet.test.tsx` (PWA), `timedSet.test.tsx` and `timedSets.test.ts` (app).

---

<!-- PL -->

# ADR 128 — Ćwiczenie można mierzyć czasem, a każda seria mówi, czym jest

Doprecyzowuje ADR 101 (wybór przed serią), 114 (sugestie) i 126 (punkt 1, czas serii) dla ćwiczeń na czas.

## Kontekst

Plank nie ma powtórzeń, a aplikacja o nie pytała (#591). Właściciel chce, żeby ćwiczenie mierzyło się powtórzeniami albo czasem, żeby w treningu był licznik ze znakiem przy czasie do osiągnięcia, a rekordem był najdłuższy czas. Zainstalowane apki i otwarta starsza PWA muszą dalej działać na tych samych danych.

## Decyzja

1. **Seria ma powtórzenia albo sekundy.** `workout_sets.durationSeconds` (może być NULL) robi z niej serię na czas i wtedy `repetitions` to 0. Dla starszego klienta 0 jest uczciwe: nie ma objętości ani powtórzeń, których nie było. Serwer odrzuca 0 powtórzeń bez czasu, więc starsza apka nie zapisze pustej kopii takiej serii.
2. **Stare serie zostają seriami powtórzeń.** Nic nie jest przeliczane, także przy zmianie pomiaru. Edycja nie zmienia rodzaju serii. Tylko starsza apka, która wpisze powtórzenia do serii na czas, zrobi z niej serię powtórzeń.
3. **Pomiar: wybór osoby, a bez niego domyślny dla ćwiczenia.** Domyślny to `exercises.timed` (false). Wybór to `users.timedExercises`, `{ [exerciseId]: timed }`; zapis niesie jedno ćwiczenie, a serwer go scala, jak wagę ciała (ADR 038), więc jest taki sam na każdym urządzeniu. Planowane serie i zakresy powtórzeń są tylko na urządzeniu (ADR 031), więc ich mechanizm nie pasował.
4. **Domyślne ćwiczenia wbudowane** (Plank, Plank boczny, Hollow body hold, Farmer walk) są w pliku źródłowym seeda. Istniejąca baza dostaje je tylko ze skryptu `scripts/backfill-timed-exercises.ts`, uruchamianego ręcznie, na próbę, dopóki nie ma `--commit` (ADR 099). Do tego czasu te ćwiczenia liczą powtórzenia, jak dotąd, i każdy może je przełączyć.
5. **Te dwa rodzaje nigdy się nie mieszają.** Na listach każda seria mówi za siebie; pomiar ćwiczenia decyduje, co się wpisuje oraz który rekord i wykres widać:

| Miejsce | Seria na czas |
|---|---|
| Rekord | najdłuższy czas; przy równych czasach ten z większym ciężarem. Rekordy ciężaru i 1RM ją pomijają |
| Wykres i historia ćwiczenia | czas najdłuższej serii w treningu; drugi rodzaj zostaje na liście sesji. Do pierwszej serii na czas widać stare powtórzenia |
| `exercise_user_stats`, `/stats/progression` | nie daje ciężaru ani powtórzeń; trening dalej liczy się jako zrobiony, z datą |
| Sugestie, „Spróbuj”, przełożenia maszyn, zwykłe powtórzenia, uwagi na Starcie | pomijana, dla czasu nic nie podpowiadamy |
| Poprzednie serie | jej czas („0:45”, „30 kg · 0:45”), tylko przy tym samym pomiarze |
| Podniesione kilogramy, objętość | nic nie dodaje |
| Liczba serii, mięśnie, planowane serie, passa | liczy się jak każda seria |
| Podsumowanie, obrazek, trener, sesje | widać jej czas |
| CSV | osobna kolumna z sekundami; eksport danych ma nowe pola |
| Scalanie ćwiczeń (ADR 123) | serie przechodzą bez zmian; wybór przechodzi, wygrywa ten dla właściwego ćwiczenia |
| Szacowany czas (ADR 126) | 45 sekund i minuta przerwy |
| Superserie, przerwa | jak przy każdej serii |

6. **W treningu** ćwiczenie na czas ma jeden główny przycisk „Licz czas” i spokojne „Wpisz czas”. „Licz czas” najpierw otwiera w tej samej karcie cel: czas tej samej serii z ostatniego treningu, a za pierwszym razem 0:30, zmieniany o 5 sekund albo wpisany, od 0:05 do 60:00 (właściciel po obejrzeniu ekranów: „ustawia się, ile czasu, i dopiero przycisk start”). „Start” liczy w górę od 0:00 do „Stop”, który zapisuje czas wytrzymany, nie cel, z ostatnim ciężarem. Pasek wypełnia się do znaku przy celu; po nim licznik idzie dalej i pokazuje, o ile więcej. Ciężaru 0 nie widać przy czasie.
7. **Licznik pamięta chwilę startu i cel**, na urządzeniu, więc tło, odświeżenie i inny ekran go nie zatrzymają. Naraz działa jeden. Cel jeszcze niewystartowany też jest zapisany. Przerwę kończy „Start”, nie „Licz czas”; timer ustawiany ręcznie (ADR 127) biegnie obok. Kończy się razem ze swoim treningiem albo ćwiczeniem, a zapomniany staje na 60:00.

## Rozważone alternatywy

- Sekundy w `repetitions` z flagą: starsze klienty pokazałyby rekord 45 powtórzeń i fałszywą objętość.
- 1 powtórzenie dla serii na czas: fałszywa objętość i fałszywy 1RM.
- Osobna tabela na wybór: nowa synchronizowana encja w trzech miejscach dla kilku znaczników.
- Dodatkowe kolumny na rekord czasu w `exercise_user_stats`: oba klienty i tak liczą rekordy z treningów.

## Konsekwencje

- Apka jeszcze bez aktualizacji pokazuje serię na czas jako „0 kg × 0”, a jej ćwiczenia dalej pytają o powtórzenia. Seria na czas z ciężarem (Farmer walk) może tam wyglądać jak rekord ciężaru aż do aktualizacji.
- Po aktualizacji apka raz pobiera pełną kopię, bo starsza wersja gubiła nowe pola.
- **Zabezpieczenie:** `backend/src/modules/workout/timedSets.itest.ts`, `backend/src/modules/user/timedExercises.test.ts`, `builtinSnapshot.test.ts`, `shared/parity/timedSets.json` i `setCount.json`, `TimedSet.test.tsx` (PWA), `timedSet.test.tsx` i `timedSets.test.ts` (apka).
