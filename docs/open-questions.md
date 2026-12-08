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
