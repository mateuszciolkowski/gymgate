# Open questions

What we do not know yet. One entry per unknown, numbered in order, never renumbered:

    ## OQ-<n> — <short question>
    Status: open | resolved → ADR NNNN
    Scope: code | global
    What we don't know: …
    Why it matters: …
    How to find out: who to ask / what to measure / what to try
    Current interim decision: what the code does now and why

Mark every place in code that depends on an interim decision with `TODO(OQ-<n>)` (`Scope: code`). Use `Scope: global` when no single place depends on it. To resolve an entry: write an ADR, set `Status: resolved → ADR NNNN`, remove the `TODO(OQ-<n>)` markers.

## OQ-1 — Can one Node version run the gates of all three components?
Status: open
Scope: global
What we don't know: Can one Node version run the gates of all three components?
Why it matters: The root `make check` runs in one shell, but `mobile/` needs Node 24 while `backend/` and `frontend/` are pinned to Node 20.
How to find out: Run the backend and frontend gates under Node 24 once and compare with CI.
Current interim decision: The root `make check` covers backend, frontend and the agent-layer guard; the app is checked with `make -C mobile check` under Node 24.

## OQ-2 — What exactly counts as a streak week in the weekly streak (issue #153)?
Status: resolved → ADR 013
Scope: code
What we don't know: Which definition of a "week" and of a counted week the owner wants for the statistics streak tile: calendar week or rolling 7 days, any completed workout or a minimum number per week, and what happens to the current week that is still in progress.
Why it matters: The number shown on the tile ("SERIA") motivates users; a rule that feels unfair (e.g. breaking the streak on Monday morning) would work against it. Both clients must use the same rule.
How to find out: Ask the owner; try the interim rule on real accounts and see whether the numbers feel right.
Current interim decision: A week is ISO Monday-Sunday in the device's local time zone; it counts with at least 1 COMPLETED workout (by `workoutDate`; drafts ignored). The streak is the number of consecutive counted weeks ending with the current week if it counts, otherwise ending with last week (the current week is still in progress, the tile says "Utrzymaj serię — zrób trening w tym tygodniu"); 0 when neither counts. Marked `TODO(OQ-2)` in `frontend/src/utils/weeklyStreak.ts` and `mobile/src/domain/weeklyStreak.ts`; shared fixture `shared/parity/weeklyStreak.json`.

## OQ-3 — Which elements should support swipe-right-to-delete with undo?
Status: resolved → ADR 014
Scope: code
What we don't know: Which list elements besides workout sets (exercise items in a workout, plans, plan items, finished workouts, exercises) should be deleted by swiping right with the "Cofnij" toast.
Why it matters: Swipe-delete needs an undo window and, for server-side cascades (plans, workouts), a deferred write; it also competes with other gestures.
How to find out: Ask the owner (issue #146).
Current interim decision: Only the sets inside an exercise card on the workout screen, in both clients (`TODO(OQ-3)` in `WorkoutItemCard`, both clients). The delete buttons with confirmation stay.

## OQ-4 — Should the PWA also require 0.5 kg steps for a set's weight (as the app does)?
Status: resolved → ADR 085
Scope: code
What we don't know: Whether set weights must be multiples of 0.5 kg in both clients. The app rejects 62.25; the PWA inputs use `step="0.5"` but accept any weight from 0 to 9999.99, like the server.
Why it matters: Two clients with one account should accept the same input. Today a value typed in the PWA that the app would refuse can still be synced; a lifting log with 1.25 kg plates would need finer steps in the app instead.
How to find out: Ask the owner (issue #193); check whether any real user logs weights outside 0.5 kg steps.
Current interim decision: The PWA does not apply the step rule (`frontend/src/utils/setValidation.ts`); the app keeps it, marked `TODO(OQ-4)` in `mobile/src/domain/validation.ts`. `shared/parity/setValidation.json` covers only the rules both share (weight 0..9999.99, integer reps 1..10000).
Answer (22.12.2026): no step rule in either client — the owner asked for sets in pounds, and 135 lb is stored as 61.23 kg. The app dropped its 0.5 kg rule.

## OQ-5 — Should an admin set a built-in plan's audience in the plan form?
Status: resolved → ADR 060
Scope: code
What we don't know: Whether the admin wants to pick „Mężczyzna / Kobieta / Uniseks” when creating or editing a built-in plan (#402), or whether the migration/seed tagging is enough.
Why it matters: A built-in plan an admin adds now gets no audience and shows as unisex under every chip; the right audience needs a database change today.
How to find out: Ask the owner when the next built-in plan is added.
Current interim decision: The audience is set by migration `20261220120000_add_plan_audience` and the seed only; the API reads it but does not write it (ADR 058). Marked `TODO(OQ-5)` in `backend/src/modules/plan/plan.schema.ts`.
Answer (20.12.2026): yes, and for every plan — the owner wants it as a plain option of each plan. The plan form has "Dla kogo" for own and built-in plans; the API takes an optional `audience` (ADR 060).

## OQ-6 — What should the training articles become?
Status: open
Scope: global
What we don't know: Whether the owner wants a public blog or an editor in the admin panel next to the articles in the app, and who checks the texts (#579). More articles in the app: yes (#629).
Why it matters: Texts in the code need a new app build for every change; a blog or an editor needs someone who writes and checks sources regularly.
How to find out: Ask the owner after they read the articles; see whether users open them.
Current interim decision: Eighteen short articles with sources in four parts, kept in both clients (ADR 112, D-206).

---

<!-- PL -->

# Otwarte pytania

Czego jeszcze nie wiemy. Jeden wpis na niewiadomą, numerowany po kolei, nigdy nie przenumerowywany:

    ## OQ-<n> — <krótkie pytanie>
    Stan: otwarte | rozstrzygnięte → ADR NNNN
    Zakres: kod | globalny
    Czego nie wiemy: …
    Dlaczego to ważne: …
    Jak to ustalić: kogo zapytać / co zmierzyć / czego spróbować
    Obecna decyzja tymczasowa: co kod robi teraz i dlaczego

Każde miejsce w kodzie zależne od decyzji tymczasowej oznacz przez `TODO(OQ-<n>)` (`Scope: code`). Użyj `Scope: global`, gdy nie zależy od niej żadne pojedyncze miejsce. Żeby rozstrzygnąć wpis: napisz ADR, ustaw `Status: resolved → ADR NNNN`, usuń znaczniki `TODO(OQ-<n>)`.

## OQ-1 — Czy jedna wersja Node może uruchomić bramki wszystkich trzech komponentów?
Stan: otwarte
Zakres: globalny
Czego nie wiemy: Czy jedna wersja Node może uruchomić bramki wszystkich trzech komponentów?
Dlaczego to ważne: Główne `make check` działa w jednej powłoce, ale `mobile/` wymaga Node 24, a `backend/` i `frontend/` są przypięte do Node 20.
Jak to ustalić: Uruchomić raz bramki backendu i frontendu pod Node 24 i porównać z CI.
Obecna decyzja tymczasowa: Główne `make check` obejmuje backend, frontend i guard warstwy agentowej; aplikację sprawdza `make -C mobile check` pod Node 24.

## OQ-2 — Co dokładnie liczy się jako tydzień serii w tygodniowej serii (issue #153)?
Stan: rozstrzygnięte → ADR 013
Zakres: kod
Czego nie wiemy: Jakiej definicji „tygodnia” i zaliczonego tygodnia chce właściciel dla kafelka serii w statystykach: tydzień kalendarzowy czy ruchome 7 dni, dowolny ukończony trening czy minimalna liczba w tygodniu, i co z bieżącym tygodniem, który jeszcze trwa.
Dlaczego to ważne: Liczba na kafelku („SERIA”) motywuje; reguła, która wydaje się niesprawiedliwa (np. zerwanie serii w poniedziałek rano), działałaby przeciwnie. Oba klienty muszą stosować tę samą regułę.
Jak to ustalić: Zapytać właściciela; sprawdzić regułę tymczasową na prawdziwych kontach i ocenić, czy liczby wydają się trafne.
Obecna decyzja tymczasowa: Tydzień to ISO poniedziałek–niedziela w lokalnej strefie czasowej urządzenia; liczy się, gdy ma co najmniej 1 trening ZAKOŃCZONY (wg `workoutDate`; szkice są pomijane). Seria to liczba kolejnych zaliczonych tygodni kończących się na bieżącym tygodniu, jeśli jest zaliczony, w przeciwnym razie na zeszłym (bieżący tydzień jeszcze trwa, kafelek pisze „Utrzymaj serię — zrób trening w tym tygodniu”); 0, gdy żaden nie jest zaliczony. Oznaczone `TODO(OQ-2)` w `frontend/src/utils/weeklyStreak.ts` i `mobile/src/domain/weeklyStreak.ts`; wspólne fixture `shared/parity/weeklyStreak.json`.

## OQ-3 — Które elementy powinny wspierać usuwanie przeciągnięciem w prawo z cofnięciem?
Stan: rozstrzygnięte → ADR 014
Zakres: kod
Czego nie wiemy: Które elementy list poza seriami treningu (ćwiczenia w treningu, plany, pozycje planu, zakończone treningi, ćwiczenia) powinny być usuwane przeciągnięciem w prawo z toastem „Cofnij”.
Dlaczego to ważne: Usuwanie gestem wymaga okna na cofnięcie, a przy kaskadach po stronie serwera (plany, treningi) odroczonego zapisu; konkuruje też z innymi gestami.
Jak to ustalić: Zapytać właściciela (issue #146).
Obecna decyzja tymczasowa: Tylko serie w karcie ćwiczenia na ekranie treningu, w obu klientach (`TODO(OQ-3)` w `WorkoutItemCard`, oba klienty). Przyciski usuwania z potwierdzeniem zostają.

## OQ-4 — Czy PWA też ma wymagać kroku 0,5 kg przy ciężarze serii (jak apka)?
Stan: rozstrzygnięte → ADR 085
Zakres: kod
Czego nie wiemy: Czy ciężar serii musi być wielokrotnością 0,5 kg w obu klientach. Apka odrzuca 62,25; pola w PWA mają `step="0.5"`, ale przyjmują dowolny ciężar od 0 do 9999,99, tak jak serwer.
Dlaczego to ważne: Dwa klienty na jednym koncie powinny przyjmować te same dane. Dziś wartość wpisana w PWA, którą apka by odrzuciła, i tak się zsynchronizuje; przy talerzach 1,25 kg drobniejszy krok trzeba by raczej dopuścić w apce.
Jak to ustalić: Zapytać właściciela (issue #193); sprawdzić, czy ktoś zapisuje ciężary spoza kroku 0,5 kg.
Obecna decyzja tymczasowa: PWA nie stosuje reguły kroku (`frontend/src/utils/setValidation.ts`); apka ją zachowuje, oznaczona `TODO(OQ-4)` w `mobile/src/domain/validation.ts`. `shared/parity/setValidation.json` obejmuje tylko wspólne reguły (ciężar 0..9999,99, całkowite powtórzenia 1..10000).
Odpowiedź (22.12.2026): bez reguły kroku w obu klientach — właściciel poprosił o serie w funtach, a 135 lb zapisuje się jako 61,23 kg. Apka nie ma już reguły 0,5 kg.

## OQ-5 — Czy admin ma ustawiać odbiorcę planu wbudowanego w formularzu planu?
Stan: rozstrzygnięte → ADR 060
Zakres: kod
Czego nie wiemy: Czy admin chce wybierać „Mężczyzna / Kobieta / Uniseks” przy tworzeniu albo edycji planu wbudowanego (#402), czy wystarcza oznaczenie z migracji i seeda.
Dlaczego to ważne: Plan wbudowany dodany teraz przez admina nie ma odbiorcy i pokazuje się jako uniseks pod każdym chipem; właściwy odbiorca wymaga dziś zmiany w bazie.
Jak to ustalić: Zapytać właściciela przy dodawaniu kolejnego planu wbudowanego.
Obecna decyzja tymczasowa: Odbiorcę ustawia tylko migracja `20261220120000_add_plan_audience` i seed; API go czyta, ale nie zapisuje (ADR 058). Oznaczone `TODO(OQ-5)` w `backend/src/modules/plan/plan.schema.ts`.
Odpowiedź (20.12.2026): tak, i przy każdym planie — właściciel chce tego jako zwykłej opcji każdego planu. Formularz planu ma „Dla kogo” przy planach własnych i wbudowanych; API przyjmuje opcjonalne `audience` (ADR 060).

## OQ-6 — Czym mają się stać artykuły o treningu?
Status: open
Zakres: globalny
Czego nie wiemy: Czy właściciel chce publicznego bloga albo edytora w panelu admina obok artykułów w aplikacji i kto sprawdza teksty (#579). Więcej artykułów w aplikacji: tak (#629).
Dlaczego to ważne: Teksty w kodzie wymagają nowego buildu apki przy każdej zmianie, a blog albo edytor wymaga kogoś, kto regularnie pisze i sprawdza źródła.
Jak to ustalić: Zapytać właściciela, gdy przeczyta artykuły; zobaczyć, czy użytkownicy je otwierają.
Obecna decyzja tymczasowa: Osiemnaście krótkich artykułów ze źródłami w czterech częściach, w obu klientach (ADR 112, D-206).
