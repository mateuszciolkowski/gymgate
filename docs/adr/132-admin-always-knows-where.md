---
paths: [frontend/src/features/admin/**, frontend/src/components/app/AdminBar.tsx, frontend/src/components/navigation/AdminNavigation.tsx, frontend/src/utils/adminPlace.ts, frontend/src/features/plans/components/PlanEditScreen.tsx, frontend/src/features/plans/components/PlanWorkspace.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 132 — The Admin Always Sees Where They Are and Whether They Edit

Supersedes point 6 of ADR 110 for ready plans (they opened on "Plany"). The rest of 107, 108, 110, 122 and 123 holds.

## Context

The owner got lost in the panel: "Gotowe plany" threw them out to the "Plany" tab with no way back, the end of "Zobacz jak ta osoba" led to the list of people, saving an exercise said nothing, and no screen said whether something was being edited. A ready plan could also be changed only one day at a time, and the computer planner saved such a day without the plan's name ("FBW - A" became "A").

## Decision

1. **"Narzędzia administratora" is a place of its own inside the PWA.** While it is open, its menu (Osoby, Ćwiczenia, Plany, Siłownie, Dziennik) stands where the app's menu does, on a phone and on a computer, and a bar on top has "Wyjdź". Everything the admin edits opens inside it, in the editors that already exist.
2. The bar (`AdminBar`) says "Oglądasz", "Edytujesz" or "Dodajesz" with the name, "Zmianę zobaczą wszyscy" for shared content, and "Bez zmian", "Niezapisane zmiany" or, for a kept draft, "Niewysłane zmiany". Editing has its own colour, but the words carry the meaning. It also shows, without the menu, when an admin edits shared content from the app's own screens.
3. The open screen says what it shows (`useAdminPlace`); unsaved changes come from the leave guard every form already uses, so the bar cannot disagree with the question asked on leaving.
4. **Plany** lists the ready plans. A plan opens whole, a new one can be added, and a new day is for everybody too. A ready plan cannot be deleted whole there. **Ćwiczenia** can add one for everybody.
5. The end of a view as a person leads back to that person's "Konto". Filters and searches are kept until logout.

## Alternatives considered

- A separate editor of ready plans: a second place to keep right.
- Only a bar with the path over the old panel: the app's menu still led out of it.
- Editing only on the app's own screens: the owner wants everything in one place.
- Only a different title on each screen: it scrolls away, and does not say whether something is unsaved.

## Consequences

- A new admin screen calls `useAdminPlace`, otherwise the bar does not name it.
- The panel is in the PWA only, so the app does not change.
- **Guardrail:** `adminPanel.test.tsx`, `AuthenticatedApp.test.tsx` (the way back), `PlanEditScreen.test.tsx` and `PlanWorkspace.test.tsx` (names and new days of ready plans).

<!-- PL -->

# ADR 132 — Admin zawsze widzi, gdzie jest i czy coś edytuje

Zastępuje punkt 6 z ADR 110 w sprawie gotowych planów (otwierały się w „Planach”). Reszta 107, 108, 110, 122 i 123 obowiązuje.

## Kontekst

Właściciel gubił się w panelu: „Gotowe plany” wyrzucały go do zakładki „Plany” bez drogi powrotnej, koniec „Zobacz jak ta osoba” prowadził do listy osób, zapis ćwiczenia niczego nie mówił, a żaden ekran nie mówił, czy coś jest edytowane. Gotowy plan dało się też zmieniać tylko po jednym dniu, a edytor na komputerze zapisywał taki dzień bez nazwy planu („FBW - A” zmieniało się w „A”).

## Decyzja

1. **„Narzędzia administratora” to osobne miejsce w PWA.** Gdy są otwarte, ich menu (Osoby, Ćwiczenia, Plany, Siłownie, Dziennik) stoi tam, gdzie menu aplikacji, na telefonie i na komputerze, a pasek na górze ma „Wyjdź”. Wszystko, co admin edytuje, otwiera się w środku, w edytorach, które już są.
2. Pasek (`AdminBar`) mówi „Oglądasz”, „Edytujesz” albo „Dodajesz” z nazwą, „Zmianę zobaczą wszyscy” przy wspólnych treściach oraz „Bez zmian”, „Niezapisane zmiany” albo, przy zachowanym szkicu, „Niewysłane zmiany”. Edycja ma własny kolor, ale znaczenie niosą słowa. Pasek, bez menu, widać też, gdy admin edytuje wspólną treść ze zwykłych ekranów aplikacji.
3. Otwarty ekran sam mówi, co pokazuje (`useAdminPlace`); niezapisane zmiany pochodzą z tego samego strażnika wyjścia, którego używa każdy formularz, więc pasek nie rozminie się z pytaniem przy wychodzeniu.
4. **Plany** to lista gotowych planów. Plan otwiera się w całości, można dodać nowy, a nowy dzień też jest dla wszystkich. Gotowego planu nie da się tam usunąć w całości. W **Ćwiczeniach** można dodać ćwiczenie dla wszystkich.
5. Koniec podglądu wraca do „Konta” tej osoby. Filtry i wyszukiwania są pamiętane do wylogowania.

## Rozważane alternatywy

- Osobny edytor gotowych planów: drugie miejsce do pilnowania.
- Sam pasek ze ścieżką nad dawnym panelem: menu aplikacji dalej z niego wyprowadzało.
- Edycja tylko na zwykłych ekranach aplikacji: właściciel chce mieć wszystko w jednym miejscu.
- Tylko inny tytuł na każdym ekranie: odjeżdża przy przewijaniu i nie mówi, czy coś czeka na zapis.

## Konsekwencje

- Nowy ekran admina woła `useAdminPlace`, inaczej pasek go nie nazwie.
- Panel jest tylko w PWA, więc apka się nie zmienia.
- **Zabezpieczenie:** `adminPanel.test.tsx`, `AuthenticatedApp.test.tsx` (droga powrotna), `PlanEditScreen.test.tsx` i `PlanWorkspace.test.tsx` (nazwy i nowe dni gotowych planów).
