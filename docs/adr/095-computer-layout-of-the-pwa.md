---
paths: [frontend/src/hooks/useWide.ts, frontend/src/components/layouts/MainLayout.tsx, frontend/src/components/navigation/SideNavigation.tsx, frontend/src/components/app/AuthenticatedApp.tsx, frontend/src/features/plans/components/PlanWorkspace.tsx, frontend/src/features/plans/components/PlanVolumePanel.tsx, frontend/src/utils/planVolume.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-24
---

# ADR-095 – On a Computer the PWA Has Its Own Layout, with a Three-Column Planner

## Context

On a computer the PWA was the phone screen in a phone-shaped frame. The owner uses a computer to make plans and look through the history, and chose the layout from mockups (#482).

## Decision

1. From 1024 px (`wide:` in CSS, `useWide()` in code) a menu stands on the left in place of the drawer and the tab bar. Under 1400 px it is narrow: icons with short names. Narrower windows, phones held sideways included, keep the phone layout; the phone frame is gone.
2. Historia shows the list and the chosen workout side by side, with every set open. Statystyki has its numbers in one row, then charts beside records. Lists of exercises stay in one column (owner: two were hard to read).
3. A plan opens in the planner: days and sets per body part, the exercises of one day, the exercise library. Under 1200 px the first two share a column. "Zapisz zmiany" saves the name and every changed day at once. Day order, "dodatkowy" and deleting a day are saved immediately, as on the phone.
4. The planner stays open when the window gets narrower, so no change is lost.
5. The planner shows what a plan adds up to: sets per part for one round of the plan (a helping part counts as half, the mark is at 10), on how many days a part is trained, and the time of a day from the user's own pace. These are information, never a block. Sources: `docs/research/plan-building.md`.
6. A plan holds no sets. The count and range on a row are the user's settings of that exercise (#304), the same in every plan.
7. Small text is one step larger than on the phone.

## Alternatives considered

- The whole week as columns: little room with five or more days.
- Stretching the phone screens: long lines and the same number of clicks.

## Consequences

- Plans have two editors in the PWA. `planDraft.ts` holds their shared rules and payload; a change to plan editing covers both.
- The native app has no such layout; it is a phone app (`mobile/docs/DECYZJE.md`, D-136).
- **Guardrail:** `PlanWorkspace.test.tsx`, `planVolume.test.ts`, `useWide.test.tsx`, `AuthenticatedApp.test.tsx` and `npm run test:layout` (three window sizes).

<!-- PL -->

# ADR-095 – Na komputerze PWA ma własny układ, z planerem w trzech kolumnach

## Kontekst

Na komputerze PWA była ekranem telefonu w ramce telefonu. Właściciel używa komputera do układania planów i przeglądania historii i wybrał układ z makiet (#482).

## Decyzja

1. Od 1024 px (`wide:` w CSS, `useWide()` w kodzie) menu stoi po lewej zamiast szuflady i dolnego paska. Poniżej 1400 px jest wąskie: ikony z krótkimi nazwami. Węższe okna, także telefon trzymany bokiem, mają układ z telefonu; ramki telefonu już nie ma.
2. Historia pokazuje obok siebie listę i wybrany trening z rozwiniętymi seriami. Statystyki mają liczby w jednym rzędzie, a niżej wykresy obok rekordów. Listy ćwiczeń zostają w jednej kolumnie (właściciel: dwie były nieczytelne).
3. Plan otwiera się w planerze: dni i serie na partię, ćwiczenia jednego dnia, biblioteka ćwiczeń. Poniżej 1200 px dwie pierwsze części dzielą kolumnę. „Zapisz zmiany” zapisuje naraz nazwę i każdy zmieniony dzień. Kolejność dni, „dodatkowy” i usunięcie dnia zapisują się od razu, jak na telefonie.
4. Planer zostaje otwarty po zwężeniu okna, więc żadna zmiana nie ginie.
5. Planer pokazuje, co daje cały plan: serie na partię w jednym przejściu planu (partia pomocnicza liczy się jako pół, kreska stoi przy 10), w ilu dniach partia pracuje i ile trwa dzień według tempa użytkownika. To informacja, nigdy blokada. Źródła: `docs/research/plan-building.md`.
6. Plan nie przechowuje serii. Liczba serii i zakres w wierszu to ustawienia użytkownika dla tego ćwiczenia (#304), takie same w każdym planie.
7. Drobny tekst jest o jeden stopień większy niż na telefonie.

## Rozważane alternatywy

- Cały tydzień jako kolumny: mało miejsca przy pięciu i więcej dniach.
- Rozciągnięcie ekranów z telefonu: długie linie i tyle samo klikania.

## Konsekwencje

- PWA ma dwa edytory planu. Wspólne reguły i dane do zapisu są w `planDraft.ts`; zmiana w edycji planu obejmuje oba.
- Aplikacja natywna nie ma takiego układu, bo działa na telefonie (`mobile/docs/DECYZJE.md`, D-136).
- **Zabezpieczenie:** `PlanWorkspace.test.tsx`, `planVolume.test.ts`, `useWide.test.tsx`, `AuthenticatedApp.test.tsx` i `npm run test:layout` (trzy rozmiary okna).
