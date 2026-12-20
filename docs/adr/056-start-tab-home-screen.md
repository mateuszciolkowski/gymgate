---
paths: [frontend/src/features/workouts/components/HomeScreen.tsx, frontend/src/features/workouts/components/TrainingsScreen.tsx, frontend/src/utils/homeHints.ts, frontend/src/components/navigation/BottomNavigation.tsx, frontend/src/components/navigation/NavigationDrawer.tsx, frontend/src/components/app/AuthenticatedApp.tsx, mobile/src/features/workouts/HomeScreen.tsx, mobile/src/features/workouts/TrainingsScreen.tsx, mobile/src/domain/homeHints.ts, mobile/src/ui/navigation/tabs.ts, mobile/src/ui/navigation/NavShell.tsx, shared/parity/homeHints.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-056 – A Start Tab Opens the App: Summary, Quick Start and Quiet Hints

## Context

The app opened on Treningi: the summary card on top of a long history list. Starting a workout from a plan took the "Trenuj" sheet or the Plany tab, and nothing used the logged data to say what to do today. The owner asked (#404, 20.12.2026) for a main screen with the most important things: the three-tile summary banner, "Dodaj dzisiejszą wagę" when today's weight is missing, a quick start with the user's (favourite) plans, and short hints such as "ostatnio dobrze Ci idzie z ćwiczeniem X" or "próbujemy dziś 50 kg?" from the exercises and the progress tracking; then that it should be its own tab instead of one of the bar's tabs, and that Treningi could hold the statistics too.

## Decision

1. **Start tab**, first in the bottom bar and the screen the app opens on (both clients): Start · Treningi · Trenuj (+) · Ćwiczenia · Plany. Statystyki leave the bar; they stay in the drawer and move into Treningi in a follow-up change (#404). The drawer lists Start first. Android back on a tab goes to Start; leaving a workout returns to the tab it was opened from.
2. **Start shows**, top to bottom: the summary card (`SummaryStatsCard`, weight rules of ADR 053, moved from Treningi); "Dodaj dzisiejszą wagę" when weight tracking is on, the log has entries and none is for today (with an empty log the "Waga" tile itself reads "Dodaj dzisiejszą wagę"); then either the workout in progress ("Trening w toku", the same card as on Treningi), or for a user without workouts the starter card (#209), or "Zacznij trening": up to three plans that start with one tap, "Pusty trening" (the "Nowy trening" sheet) and "Wszystkie plany" (the Plany tab); last, up to two hints.
3. **Quick start** (`quickStartPlans`): the favourite plans, else the user's own; the plan done longest ago first, so a rotation (A, B, A …) shows the next day first; plans never done come after them in list order; at most 3. Drafts do not count.
4. **Hints** (`homeHints`), plain text cards, no new training rules, only completed workouts:
   - *Target*, only with "Sugestie progresu" on: the progression assistant's advice (`progressionAdvice`, ADR 020, with the exercise's rep range, planned sets, weight step and, for bodyweight exercises, today's weight when ADR 039/053 allow it) for the exercises of the first quick-start plan in plan order; a weight step is preferred ("Dziś spróbuj 65 kg", "Wyciskanie leżąc · 3 × 6 powt."), else the first rep or set advice. Exercises last done on a named machine are skipped, as their setups are compared only on the workout screen (#304).
   - *Progress*: the exercise whose last session, within 14 days and with at least 3 sessions, set an e1RM record and gained over 4 weeks (`exerciseInsights` of the exercise stats); the biggest gain wins ("Ostatnio dobrze Ci idzie: Przysiad", "Rekord w ostatnim treningu, +12,5% siły w 4 tygodnie"). Not shown for the target's exercise.
   - No data, a long break or thin history: no hint.
5. **Treningi** keeps the workout in progress and the history with its sort; the summary card and the starter card moved to Start. No backend, schema or sync change.

## Alternative considered

- Start as the top of Treningi above the history: the owner chose a separate tab; a long history under the quick start buries it.
- Replacing Plany in the bar: plans are edited often; Statystyki move into Treningi instead.
- Hints with own rules (streaks, volume): new rules would contradict the workout screen; reusing the assistant and the stats keeps one truth.

## Consequences

- One tap from opening the app to a workout from the next plan; the hint matches what the workout screen will suggest.
- Statystyki are one tap further (drawer) until they join Treningi.
- **Guardrail:** fixture `shared/parity/homeHints.json` in both parity suites; `HomeScreen.test.tsx` (PWA, app), `BottomNavigation.test.tsx`, `BottomBar.test.tsx` and the touch-target tests in both clients.

<!-- PL -->

# ADR-056 – Zakładka Start otwiera aplikację: podsumowanie, szybki start i ciche podpowiedzi

## Kontekst

Aplikacja otwierała się na Treningach: karta podsumowania nad długą listą historii. Trening z planu zaczynało się z arkusza „Trenuj” albo z zakładki Plany i nic nie korzystało z wpisanych danych, żeby powiedzieć, co zrobić dziś. Właściciel poprosił (#404, 20.12.2026) o główny ekran z najważniejszymi rzeczami: baner z trzema kafelkami, „Dodaj dzisiejszą wagę”, gdy brakuje dzisiejszej wagi, szybki start z planami użytkownika (ulubionymi) i krótkie podpowiedzi typu „ostatnio dobrze Ci idzie z ćwiczeniem X” albo „próbujemy dziś 50 kg?” na podstawie ćwiczeń i śledzenia progresu; potem, żeby był osobną zakładką zamiast jednej z zakładek paska, a Treningi mogły objąć też statystyki.

## Decyzja

1. **Zakładka Start**, pierwsza w dolnym pasku i ekran, na którym otwiera się aplikacja (oba klienty): Start · Treningi · Trenuj (+) · Ćwiczenia · Plany. Statystyki schodzą z paska; zostają w szufladzie i w kolejnej zmianie trafią do Treningów (#404). Szuflada pokazuje Start jako pierwszy. Wstecz na Androidzie na zakładce prowadzi na Start; wyjście z treningu wraca do zakładki, z której go otwarto.
2. **Start pokazuje** od góry: kartę podsumowania (`SummaryStatsCard`, zasady wagi z ADR 053, przeniesiona z Treningów); „Dodaj dzisiejszą wagę”, gdy śledzenie wagi jest włączone, dziennik ma wpisy i żaden nie jest z dziś (przy pustym dzienniku sam kafelek „Waga” mówi „Dodaj dzisiejszą wagę”); potem albo trwający trening („Trening w toku”, ta sama karta co na Treningach), albo dla użytkownika bez treningów kartę startową (#209), albo „Zacznij trening”: do trzech planów zaczynanych jednym dotknięciem, „Pusty trening” (arkusz „Nowy trening”) i „Wszystkie plany” (zakładka Plany); na końcu do dwóch podpowiedzi.
3. **Szybki start** (`quickStartPlans`): plany ulubione, a bez nich własne; najpierw plan robiony najdawniej, więc przy rotacji (A, B, A …) pierwszy jest następny dzień; plany nigdy nierobione po nich, w kolejności listy; najwyżej 3. Szkice się nie liczą.
4. **Podpowiedzi** (`homeHints`), zwykłe karty tekstowe, bez nowych zasad treningowych, tylko z zakończonych treningów:
   - *Cel*, tylko przy włączonych „Sugestiach progresu”: rada asystenta progresji (`progressionAdvice`, ADR 020, z zakresem powtórzeń ćwiczenia, planowanymi seriami, krokiem ciężaru i, przy ćwiczeniach z masą ciała, dzisiejszą wagą, gdy pozwalają ADR 039/053) dla ćwiczeń pierwszego planu szybkiego startu w kolejności planu; pierwszeństwo ma dołożenie ciężaru („Dziś spróbuj 65 kg”, „Wyciskanie leżąc · 3 × 6 powt.”), inaczej pierwsza rada o powtórzeniu albo serii. Ćwiczenia robione ostatnio na nazwanej maszynie są pomijane, bo jej ustawienia porównuje tylko ekran treningu (#304).
   - *Postęp*: ćwiczenie, którego ostatnia sesja, w ciągu 14 dni i przy co najmniej 3 sesjach, pobiła rekord e1RM i ma przyrost w 4 tygodnie (`exerciseInsights` ze statystyk ćwiczenia); wygrywa największy przyrost („Ostatnio dobrze Ci idzie: Przysiad”, „Rekord w ostatnim treningu, +12,5% siły w 4 tygodnie”). Nie dla ćwiczenia z podpowiedzi celu.
   - Brak danych, długa przerwa albo krótka historia: bez podpowiedzi.
5. **Treningi** zostają z trwającym treningiem i historią z sortowaniem; karta podsumowania i karta startowa przeszły na Start. Bez zmian w backendzie, schemacie i synchronizacji.

## Rozważona alternatywa

- Start jako góra Treningów nad historią: właściciel wybrał osobną zakładkę; długa historia pod szybkim startem go zasłania.
- Zastąpienie Planów w pasku: plany edytuje się często; zamiast tego Statystyki trafią do Treningów.
- Podpowiedzi z własnymi zasadami (serie tygodni, objętość): nowe zasady przeczyłyby ekranowi treningu; użycie asystenta i statystyk trzyma jedną prawdę.

## Konsekwencje

- Jedno dotknięcie od otwarcia aplikacji do treningu z następnego planu; podpowiedź zgadza się z tym, co zaproponuje ekran treningu.
- Statystyki są o jedno dotknięcie dalej (szuflada), dopóki nie trafią do Treningów.
- **Zabezpieczenie:** fixture `shared/parity/homeHints.json` w obu zestawach parytetu; `HomeScreen.test.tsx` (PWA, apka), `BottomNavigation.test.tsx`, `BottomBar.test.tsx` i testy celów dotyku w obu klientach.
