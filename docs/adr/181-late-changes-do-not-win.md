---
paths: [backend/src/modules/workout/changeTime.ts, backend/src/modules/workout/workout.service.ts, frontend/src/utils/syncManager.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 181 — A Change That Waited Offline Does Not Beat a Newer One

## Context

The app's changes carry their time and the server keeps the newer one. The PWA's queue sent plain REST requests with no time, so a change made offline in the morning overwrote one made on the phone at noon. A workout begun offline in the PWA was also merged into another one in progress, which mixed the sets of two workouts.

## Decision

1. A queued PWA change of a workout, exercise or set sends `changeAgeMs`, how long ago it was made. The server counts back from its own clock and keeps the record when it was changed later.
2. Two minutes of difference are tolerated, because one device's changes can be stored that far apart on a slow connection.
3. Finishing a workout always works; only its other, older fields are ignored.
4. A workout that reaches the server over a minute after its start, while one with another start is in progress, is a workout of its own. The later start is the one in progress, as in sync.

## Alternative considered

- Sending the time of the change: a device with a wrong clock would always win or always lose.
- A request header: a new one is refused by CORS on a server not deployed yet; an unknown body field is ignored.

## Consequences

- Plans, gyms and settings are not covered: they are not queued in the PWA, or hold one value.
- Two workouts can be in progress after a sync; the older one waits in History.
- **Guardrail:** `backend/src/modules/workout/reliability.itest.ts`, `frontend/src/utils/syncManager.test.ts`.

---

<!-- PL -->

# ADR 181 — Zmiana, która czekała offline, nie wygrywa z nowszą

## Kontekst

Zmiany z apki niosą swój czas i serwer zostawia nowszą. Kolejka PWA wysyłała zwykłe żądania REST bez czasu, więc zmiana zrobiona offline rano nadpisywała tę zrobioną na telefonie w południe. Trening zaczęty offline w PWA był też łączony z innym trwającym, przez co mieszały się serie dwóch treningów.

## Decyzja

1. Zmiana treningu, ćwiczenia albo serii z kolejki PWA wysyła `changeAgeMs`, czyli jak dawno ją zrobiono. Serwer odlicza to od własnego zegara i zostawia rekord, jeśli zmieniono go później.
2. Dwie minuty różnicy są dopuszczalne, bo przy słabym łączu zmiany z jednego urządzenia mogą się zapisać w takim odstępie.
3. Zakończenie treningu zawsze działa; pomijane są tylko jego pozostałe, starsze pola.
4. Trening, który dociera do serwera ponad minutę po swoim starcie, gdy trwa inny o innym starcie, jest osobnym treningiem. Trwającym zostaje ten zaczęty później, jak w synchronizacji.

## Rozważana alternatywa

- Wysyłanie czasu zmiany: urządzenie ze złym zegarem zawsze by wygrywało albo zawsze przegrywało.
- Nagłówek żądania: nowy jest odrzucany przez CORS na serwerze jeszcze niewdrożonym; nieznane pole treści jest pomijane.

## Konsekwencje

- Plany, siłownie i ustawienia nie są objęte: PWA nie trzyma ich w kolejce albo mają jedną wartość.
- Po synchronizacji mogą trwać dwa treningi; starszy czeka w Historii.
- **Zabezpieczenie:** `backend/src/modules/workout/reliability.itest.ts`, `frontend/src/utils/syncManager.test.ts`.
