---
paths: [frontend/src/utils/localStore.ts, frontend/src/utils/auth.ts, frontend/src/utils/syncManager.ts, frontend/src/contexts/data/useDataStore.ts, frontend/src/contexts/data/useWorkoutSetActions.ts, frontend/src/contexts/data/useWorkoutExerciseActions.ts]
owner: "@mateuszciolkowski"
date: 2026-12-24
---

# In the PWA a saved set vanished and came back

## Symptom

During a workout "a set appears and disappears" (#507), mostly on a weak connection. The set was on the screen, went away, and returned after the next sync.

## Root cause

A refresh reads the workouts from the server and replaces the local ones. It was guarded by a counter of local changes: a change made after the request started made the answer stale. The set, however, changes the local workout before its own POST is answered. A refresh that starts after the change and is answered before the server has the set sees no newer change, so an answer without the set looked fresh. A second gap: the check stood before an `await`, and a set could be added between the check and the write.

## Fix

`authFetch` counts every write to `/api/workouts` as in flight until its answer. `localStore.workoutsChangedSince` is true while one is in flight or when one ended or a local change happened since the refresh began; such an answer is dropped and the next refresh brings the data. The check is the last step before the write, with no `await` between. The native app was not affected: its change and its outbox entry are one transaction and a pull skips rows with pending entries.

## How to detect next time

`auth.test.ts` and `DataContext.test.tsx` (#507) hold the POST open while a refresh is answered. By hand: delay the set's POST by 2 seconds, run a refresh meanwhile and count the rows. A new way to write workouts goes through `authFetch` or calls `trackWorkoutRequest`.

---

<!-- PL -->

# W PWA zapisana seria znikała i wracała

## Objaw

W trakcie treningu „seria pojawia się i znika” (#507), głównie przy słabym zasięgu. Seria była na ekranie, znikała i wracała po następnej synchronizacji.

## Przyczyna

Odświeżenie czyta treningi z serwera i podmienia lokalne. Chronił je licznik lokalnych zmian: zmiana po starcie zapytania unieważniała odpowiedź. Seria zmienia jednak lokalny trening, zanim przyjdzie odpowiedź na jej własny POST. Odświeżenie, które ruszyło po zmianie, a dostało odpowiedź, zanim serwer miał serię, nie widzi nowszej zmiany, więc odpowiedź bez serii wyglądała na świeżą. Druga luka: sprawdzenie stało przed `await` i seria mogła dojść między sprawdzeniem a zapisem.

## Poprawka

`authFetch` liczy każdy zapis do `/api/workouts` jako wysyłany aż do odpowiedzi. `localStore.workoutsChangedSince` jest prawdą, gdy jakiś jest w drodze albo gdy od startu odświeżenia któryś się skończył lub zaszła lokalna zmiana; taka odpowiedź jest pomijana, a dane przynosi następne odświeżenie. Sprawdzenie jest ostatnim krokiem przed zapisem, bez `await` pomiędzy. Aplikacji natywnej to nie dotyczyło: zmiana i wpis w kolejce to jedna transakcja, a pobieranie pomija wiersze z oczekującymi wpisami.

## Jak wykryć następnym razem

`auth.test.ts` i `DataContext.test.tsx` (#507) wstrzymują POST, gdy odświeżenie dostaje odpowiedź. Ręcznie: opóźnij POST serii o 2 sekundy, w tym czasie odśwież i policz wiersze. Nowy sposób zapisu treningów idzie przez `authFetch` albo woła `trackWorkoutRequest`.
