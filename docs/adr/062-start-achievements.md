---
paths: [frontend/src/utils/summaryStats.ts, mobile/src/domain/summaryStats.ts, frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts, frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, shared/parity/summaryStats.json, shared/parity/homeHints.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-062 – "Twoje osiągnięcia" on Start: Achievement Stats and a Gentle Note on a Drop

## Context

The owner asked (20.12.2026) for the summary card on Start to show information that really helps or motivates, under a heading "Twoje osiągnięcia", and for a gentle, slightly red note when an exercise went down (e.g. bench 80 kg, then 75 kg) saying not to worry, the next one will bounce back. Volume and total-kg stats were rejected as meaningless.

## Decision

1. The summary card on Start sits under the section label "Twoje osiągnięcia".
2. New optional stats in the picker (both clients, `summaryStats`):
   - "Rekord" (`lastRecord`, "Ostatni rekord"): the newest set that beat the exercise's best e1RM: "<kg> kg × <reps>" and "<exercise> · <days ago>"; "–" / "jeszcze przed Tobą" without one.
   - "Rekord serii" (`streakBest`, "Najdłuższa seria tygodni"): the longest run of weeks that met their goal, never below the current streak: "<n>" and "tyg. · teraz <streak>".
   - "Ulubione" (`favouriteExercise`, "Ulubione ćwiczenie miesiąca"): the exercise in the most workouts this month, a tie to the one done last: "<exercise>" and "<n>× · ten mies.".
3. "Waga" shows the change against the newest entry at least 30 days before the last one ("-0,8 kg · 30 dni", "bez zmian · 30 dni"); without such an entry it stays as before.
4. **Drop note** (`dipNote` in `homeHints`): in the newest completed workout (within 14 days), the exercise whose heaviest set is lighter than in its previous session, the biggest relative drop first, shows under the card in the theme's error colour, tinted: "Ostatnio słabiej: <exercise>", "<kg> kg, wcześniej <kg> kg. Nie przejmuj się, gorszy dzień każdemu się zdarza. Następnym razem odbijemy!". Nothing when nothing dropped.
5. No backend, schema or sync change; the exercise names come from the workouts already on the device.

## Alternative considered

- Volume and total kg lifted: rejected by the owner.
- The drop as one of the two hints: the owner wanted it with the achievements, and it would push a progress hint out.

## Consequences

- The card can tell a whole story (record, streak, favourite) while the defaults stay as they were.
- **Guardrail:** `shared/parity/summaryStats.json` (the "achievements" case, `names`) and `shared/parity/homeHints.json` (`dip`) in both parity suites; `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR-062 – „Twoje osiągnięcia” na Start: statystyki osiągnięć i łagodna notka przy spadku

## Kontekst

Właściciel poprosił (20.12.2026), żeby karta podsumowania na Start pokazywała informacje, które naprawdę pomagają albo motywują, pod nagłówkiem „Twoje osiągnięcia”, oraz o łagodną, lekko czerwoną notkę, gdy ćwiczenie spadło (np. wyciskanie 80 kg, potem 75 kg), mówiącą, żeby się nie przejmować, następnym razem się odbije. Statystyki objętości i łącznych kilogramów odrzucił jako bez sensu.

## Decyzja

1. Karta podsumowania na Start jest pod etykietą sekcji „Twoje osiągnięcia”.
2. Nowe opcjonalne statystyki w wyborze (oba klienty, `summaryStats`):
   - „Rekord” (`lastRecord`, „Ostatni rekord”): najnowsza seria, która pobiła najlepszy e1RM ćwiczenia: „<kg> kg × <powt>” i „<ćwiczenie> · <ile dni temu>”; bez niej „–” / „jeszcze przed Tobą”.
   - „Rekord serii” (`streakBest`, „Najdłuższa seria tygodni”): najdłuższy ciąg tygodni ze spełnionym celem, nigdy mniej niż obecna seria: „<n>” i „tyg. · teraz <seria>”.
   - „Ulubione” (`favouriteExercise`, „Ulubione ćwiczenie miesiąca”): ćwiczenie z największej liczby treningów w tym miesiącu, przy remisie robione ostatnio: „<ćwiczenie>” i „<n>× · ten mies.”.
3. „Waga” pokazuje zmianę względem najnowszego wpisu sprzed co najmniej 30 dni od ostatniego („-0,8 kg · 30 dni”, „bez zmian · 30 dni”); bez takiego wpisu zostaje jak wcześniej.
4. **Notka o spadku** (`dipNote` w `homeHints`): w najnowszym ukończonym treningu (do 14 dni) ćwiczenie, którego najcięższa seria jest lżejsza niż na poprzedniej sesji, największy względny spadek pierwszy, pokazuje się pod kartą w kolorze błędu motywu, z lekkim tłem: „Ostatnio słabiej: <ćwiczenie>”, „<kg> kg, wcześniej <kg> kg. Nie przejmuj się, gorszy dzień każdemu się zdarza. Następnym razem odbijemy!”. Bez spadku nic.
5. Bez zmian w backendzie, schemacie i synchronizacji; nazwy ćwiczeń pochodzą z treningów, które już są na urządzeniu.

## Rozważona alternatywa

- Objętość i łączne kilogramy: odrzucone przez właściciela.
- Spadek jako jedna z dwóch podpowiedzi: właściciel chciał go przy osiągnięciach, a wypchnąłby podpowiedź o postępie.

## Konsekwencje

- Karta może opowiedzieć całą historię (rekord, seria, ulubione), a domyślne kafelki zostają jak były.
- **Guardrail:** `shared/parity/summaryStats.json` (przypadek „achievements”, `names`) i `shared/parity/homeHints.json` (`dip`) w obu zestawach parytetu; `HomeScreen.test.tsx` w obu klientach.
