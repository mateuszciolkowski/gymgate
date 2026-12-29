---
paths: [frontend/src/features/admin/**, frontend/src/components/app/AdminBar.tsx, frontend/src/utils/adminPlace.ts, frontend/src/features/plans/components/PlanEditScreen.tsx, frontend/src/features/plans/components/PlanWorkspace.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 132 — The Admin Always Sees Where They Are and Whether They Edit

Supersedes point 6 of ADR 110 for ready plans (they opened on "Plany"). The rest of 107, 108, 110, 122 and 123 holds.

## Context

The owner got lost in the panel: "Gotowe plany" threw them out to the "Plany" tab with no way back, the end of "Zobacz jak ta osoba" led to the list of people, saving an exercise said nothing, and no screen said whether something was being edited. A ready plan could also be changed only one day at a time, and the computer planner saved such a day without the plan's name ("FBW - A" became "A").

## Decision

1. **One bar over the admin's screens** (`AdminBar`): the path, "Oglądasz" or "Edytujesz" with the name, "Zmianę zobaczą wszyscy" for shared content, and "Bez zmian", "Niezapisane zmiany" or, for a kept draft, "Niewysłane zmiany". Editing has its own colour, but the words carry the meaning. The panel's first screen has no bar: its title and tabs say it.
2. The open screen says where it is (`useAdminPlace`); unsaved changes come from the leave guard every form already uses, so the bar cannot disagree with the question asked on leaving.
3. The bar also shows when an admin edits a ready plan or a shared exercise outside the panel: the change reaches everybody there too.
4. **Ready plans have a list in the panel.** A plan opens whole in the usual editor, and going back leads to that list. A ready plan cannot be deleted whole there, and a new day of it is ready too.
5. The end of a view as a person leads back to that person's "Konto". Tabs, filters and searches of the panel are kept until logout.

## Alternatives considered

- A separate editor of ready plans: a second place to keep right.
- Only a different title on each screen: it scrolls away, and does not say whether something is unsaved.

## Consequences

- A new admin screen calls `useAdminPlace`, otherwise it has no bar.
- The panel is in the PWA only, so the app does not change.
- **Guardrail:** `adminPanel.test.tsx`, `AuthenticatedApp.test.tsx` (the way back), `PlanEditScreen.test.tsx` and `PlanWorkspace.test.tsx` (names and new days of ready plans).

<!-- PL -->

# ADR 132 — Admin zawsze widzi, gdzie jest i czy coś edytuje

Zastępuje punkt 6 z ADR 110 w sprawie gotowych planów (otwierały się w „Planach”). Reszta 107, 108, 110, 122 i 123 obowiązuje.

## Kontekst

Właściciel gubił się w panelu: „Gotowe plany” wyrzucały go do zakładki „Plany” bez drogi powrotnej, koniec „Zobacz jak ta osoba” prowadził do listy osób, zapis ćwiczenia niczego nie mówił, a żaden ekran nie mówił, czy coś jest edytowane. Gotowy plan dało się też zmieniać tylko po jednym dniu, a edytor na komputerze zapisywał taki dzień bez nazwy planu („FBW - A” zmieniało się w „A”).

## Decyzja

1. **Jeden pasek nad ekranami admina** (`AdminBar`): ścieżka, „Oglądasz” albo „Edytujesz” z nazwą, „Zmianę zobaczą wszyscy” przy wspólnych treściach oraz „Bez zmian”, „Niezapisane zmiany” albo, przy zachowanym szkicu, „Niewysłane zmiany”. Edycja ma własny kolor, ale znaczenie niosą słowa. Pierwszy ekran panelu nie ma paska: mówią to tytuł i zakładki.
2. Otwarty ekran sam mówi, gdzie jest (`useAdminPlace`); niezapisane zmiany pochodzą z tego samego strażnika wyjścia, którego używa każdy formularz, więc pasek nie rozminie się z pytaniem przy wychodzeniu.
3. Pasek widać też, gdy admin edytuje gotowy plan albo wspólne ćwiczenie poza panelem: tam zmiana również trafia do wszystkich.
4. **Gotowe plany mają listę w panelu.** Plan otwiera się w całości w zwykłym edytorze, a powrót prowadzi do tej listy. Gotowego planu nie da się tam usunąć w całości, a jego nowy dzień też jest gotowy.
5. Koniec podglądu wraca do „Konta” tej osoby. Zakładki, filtry i wyszukiwania panelu są pamiętane do wylogowania.

## Rozważane alternatywy

- Osobny edytor gotowych planów: drugie miejsce do pilnowania.
- Tylko inny tytuł na każdym ekranie: odjeżdża przy przewijaniu i nie mówi, czy coś czeka na zapis.

## Konsekwencje

- Nowy ekran admina woła `useAdminPlace`, inaczej nie ma paska.
- Panel jest tylko w PWA, więc apka się nie zmienia.
- **Zabezpieczenie:** `adminPanel.test.tsx`, `AuthenticatedApp.test.tsx` (droga powrotna), `PlanEditScreen.test.tsx` i `PlanWorkspace.test.tsx` (nazwy i nowe dni gotowych planów).
