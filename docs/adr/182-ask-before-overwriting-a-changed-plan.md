---
paths: [backend/src/modules/plan/plan.service.ts, frontend/src/contexts/data/usePlanActions.ts, frontend/src/utils/planChanged.ts, mobile/src/domain/planChanged.ts, mobile/src/features/plans/PlanFormScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-02
---

# ADR 182 — Ask Before Overwriting a Plan Day Changed Meanwhile

## Context

A coach's send is refused when the trainee's plan changed (ADR 074), but the trainee's own save was not checked: a form opened before the coach's change, or before an edit on the phone, overwrote it without a word. The PWA also read plans only at its start, so it worked on old copies for hours.

## Decision

1. Saving a plan day whose content changed since the edit started asks (owner, 2027-01-02): "Którą wersję zostawić?", "Weź nową" or "Zapisz moją". The window lists what each version changed since the edit started (`planSideChanges`) and says the other one is lost. Closing it goes back to the edit.
2. Content = names, who it is for, exercises with their order, alternatives and pairs (`samePlan`, `shared/parity/planChanged.json`). Another place among the days or a new version is saved without a question.
3. The PWA sends the optional `expectedUpdatedAt`; the server answers 409. Older clients send none and are not checked.
4. The app compares with the plan on the phone and asks for a sync when the form opens.
5. The PWA reads the user's own plans with every refresh.

## Alternative considered

- Merging both edits: nobody could say what the day will look like.

## Consequences

- The app saves offline, so a change it has not received yet cannot be asked about; the later edit wins, as before (ADR 074 for a coach's).
- **Guardrail:** `plan-versions.itest.ts`, `DataContext.test.tsx`, `PlanFormScreen.test.tsx`, `PlanWorkspace.test.tsx`, `plans.test.tsx`.

---

<!-- PL -->

# ADR 182 — Pytanie przed nadpisaniem dnia planu zmienionego w międzyczasie

## Kontekst

Wysyłka trenera jest odrzucana, gdy plan podopiecznego się zmienił (ADR 074), ale zapis samego podopiecznego nie był sprawdzany: formularz otwarty przed zmianą trenera albo przed edycją na telefonie nadpisywał ją bez słowa. PWA czytała też plany tylko przy starcie, więc godzinami pracowała na starych kopiach.

## Decyzja

1. Zapis dnia planu, którego treść zmieniła się od początku edycji, pyta (właściciel, 2027-01-02): „Którą wersję zostawić?”, „Weź nową” albo „Zapisz moją”. Okno wypisuje, co każda wersja zmieniła od początku edycji (`planSideChanges`), i mówi, że druga przepadnie. Zamknięcie wraca do edycji.
2. Treść = nazwy, dla kogo, ćwiczenia z kolejnością, alternatywami i parami (`samePlan`, `shared/parity/planChanged.json`). Inne miejsce wśród dni albo nowa wersja zapisuje się bez pytania.
3. PWA wysyła opcjonalne `expectedUpdatedAt`; serwer odpowiada 409. Starsze klienty go nie wysyłają i nie są sprawdzane.
4. Apka porównuje z planem w telefonie i prosi o synchronizację przy otwarciu formularza.
5. PWA czyta własne plany użytkownika przy każdym odświeżeniu.

## Rozważana alternatywa

- Łączenie obu edycji: nikt nie umiałby powiedzieć, jak będzie wyglądał dzień.

## Konsekwencje

- Apka zapisuje offline, więc o zmianę, której jeszcze nie dostała, nie zapyta; wygrywa późniejsza edycja, jak dotąd (dla trenera ADR 074).
- **Zabezpieczenie:** `plan-versions.itest.ts`, `DataContext.test.tsx`, `PlanFormScreen.test.tsx`, `PlanWorkspace.test.tsx`, `plans.test.tsx`.
