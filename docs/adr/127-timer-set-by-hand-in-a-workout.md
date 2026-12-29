---
paths: [frontend/src/features/workouts/components/workout-detail/ActiveWorkoutBar.tsx, frontend/src/features/workouts/components/workout-detail/CustomTimerChip.tsx, frontend/src/features/workouts/components/workout-detail/CustomTimerSheet.tsx, frontend/src/features/workouts/components/workout-detail/customTimerStore.ts, frontend/src/features/workouts/components/workout-detail/CountdownChip.tsx, mobile/src/features/workouts/ActiveWorkoutBar.tsx, mobile/src/features/workouts/CustomTimerChip.tsx, mobile/src/features/workouts/CustomTimerSheet.tsx, mobile/src/features/workouts/customTimerStore.ts, mobile/src/features/workouts/CountdownChip.tsx, shared/parity/restTimer.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 127 — The Time of a Workout Opens a Timer Set by Hand

## Context

The owner wants to set any timer during a workout, apart from the sets and the rest (#607). It has to be visible but small: the owner likes the screen of a workout as it is and does not want more on it.

## Decision

1. **No new button.** A small stopwatch stands beside the workout's time; the time and the stopwatch are one button of at least 44×44.
2. **One window:** 1, 2, 3 and 4 min start at once, "Własny czas" takes 1 second to 60 minutes. While the timer runs, the window shows what is left, stops it or starts anew. There is one such timer at a time.
3. **A pill "Timer 4:32 ✕"** above the bottom bar, only while it runs, above the pill of the rest when both run. The list under it gets room for each pill.
4. **The end** is a beep (PWA), a vibration and "Koniec czasu", also on another screen of the app and with the rest timer off. The beep obeys "Dźwięk na koniec", the only sound setting; that switch is therefore always shown, not only with the rest timer on.
5. **The end time is kept on the device**, so leaving the screen, the background and a reload do not lose the timer. One that ended meanwhile makes no late sound, but "Koniec czasu" stays until it has been on the screen for 10 seconds.
6. **It ends with its workout**, wherever that was finished or deleted.

## Alternatives considered

- A button in the bottom bar or under "⋯": the first makes the screen busier, the second hides the timer.
- A notification or a countdown in the Live Activity: needs a new dependency or a change of the native widget. The rest timer has neither.

## Consequences

- With the phone locked nothing sounds at the end: iOS stops the page and the app. The screen stays on during a workout (#586), so this concerns a phone locked by hand.
- The rest and this timer share the pill (`CountdownChip`), the clock (`useCountdownClock`) and the end signal (`signalEnd`); a timed exercise (#591) can use them too.
- **Guardrail:** `shared/parity/restTimer.json` (`timerPresets`, `timerInput`, `storedTimer`) and `CustomTimer.test.tsx` in both clients.

---

<!-- PL -->

# ADR 127 — Czas treningu otwiera timer ustawiany ręcznie

## Kontekst

Właściciel chce w trakcie treningu nastawić dowolny timer, niezależny od serii i przerwy (#607). Ma być widoczny, ale mały: ekran trwającego treningu podoba się właścicielowi taki, jaki jest, i nie ma na nim przybywać rzeczy.

## Decyzja

1. **Bez nowego przycisku.** Przy czasie treningu stoi mały stoper; czas i stoper to jeden przycisk o polu co najmniej 44×44.
2. **Jedno okno:** 1, 2, 3 i 4 min ruszają od razu, „Własny czas” przyjmuje od 1 sekundy do 60 minut. Gdy timer działa, okno pokazuje, ile zostało, zatrzymuje go albo zaczyna od nowa. Taki timer jest jeden naraz.
3. **Pastylka „Timer 4:32 ✕”** nad dolnym paskiem, tylko gdy timer działa; przy obu naraz stoi nad pastylką przerwy. Lista pod spodem dostaje miejsce na każdą z nich.
4. **Koniec** to sygnał (PWA), wibracja i „Koniec czasu”, także na innym ekranie aplikacji i przy wyłączonym odliczaniu przerwy. Sygnał słucha „Dźwięk na koniec”, jedynego ustawienia dźwięku; dlatego ten przełącznik widać zawsze, a nie tylko przy włączonej przerwie.
5. **Chwila końca jest zapisana na urządzeniu**, więc wyjście z ekranu, tło i odświeżenie nie gubią timera. Ten, który skończył się w tym czasie, nie dzwoni z opóźnieniem, ale „Koniec czasu” zostaje, aż będzie na ekranie przez 10 sekund.
6. **Kończy się razem z treningiem**, gdziekolwiek został zakończony albo usunięty.

## Rozważane alternatywy

- Przycisk w dolnym pasku albo pod „⋯”: pierwszy zagęszcza ekran, drugi chowa timer.
- Powiadomienie albo odliczanie w Live Activity: wymaga nowej zależności albo zmiany natywnego widgetu. Timer przerwy też tego nie ma.

## Konsekwencje

- Przy zablokowanym telefonie na końcu nic nie zadzwoni: iOS zatrzymuje stronę i aplikację. W trakcie treningu ekran nie gaśnie (#586), więc dotyczy to telefonu zablokowanego ręcznie.
- Przerwa i ten timer mają wspólną pastylkę (`CountdownChip`), zegar (`useCountdownClock`) i sygnał końca (`signalEnd`); ćwiczenie na czas (#591) też może ich użyć.
- **Guardrail:** `shared/parity/restTimer.json` (`timerPresets`, `timerInput`, `storedTimer`) i `CustomTimer.test.tsx` w obu klientach.
