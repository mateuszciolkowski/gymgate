---
paths: [frontend/eslint.config.js, mobile/eslint.config.js, frontend/src/utils/plainText.ts, mobile/src/domain/plainText.ts, frontend/src/features/plans/components/PlanExerciseRow.tsx, mobile/src/features/plans/PlanExerciseRow.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 118 — Texts Have No Long Dashes, and a Ready Plan Says "Kilka wariantów"

Partly supersedes ADR 117 (point 4).

## Context

The owner finds long dashes in the app ugly, and the line "2, 3, 4 lub 5 dni" under a ready plan hard to read. The exercises of a plan's day were a bare numbered list.

## Decision

1. **No "—" or "–" in a text the user sees**, in both clients. A range has a hyphen ("8-12", "9-15 listopada"), a range over two months has "do", a sentence has a comma or a colon, and a missing value says "brak". An empty weight in the set editor shows "?".
2. **Descriptions of built-in exercises** still have dashes in the shared database; both clients show them without (`noDashes`), so the database is not touched.
3. **A ready plan with variants says "Kilka wariantów"** and for whom it is; the numbers stand on the switch.
4. **An exercise of a plan's day** shows its photo, name and main parts, the same row as in the survey.

## Consequences

- Code comments and docs may use dashes.
- **Guardrail:** the lint rule `no-restricted-syntax` in both clients refuses such a text; `plainText.test.ts` in both.

---

<!-- PL -->

# ADR 118 — Teksty bez długich myślników, a gotowy plan mówi „Kilka wariantów”

Częściowo zastępuje ADR 117 (punkt 4).

## Kontekst

Właścicielowi nie podobają się długie myślniki w aplikacji, a linia „2, 3, 4 lub 5 dni” pod gotowym planem źle się czyta. Ćwiczenia dnia planu były gołą listą z numerami.

## Decyzja

1. **Żadnych „—” ani „–” w tekście, który widzi użytkownik**, w obu klientach. Zakres ma łącznik („8-12”, „9-15 listopada”), zakres przez dwa miesiące ma „do”, zdanie ma przecinek albo dwukropek, a brak wartości to „brak”. Pusty ciężar w edytorze serii pokazuje „?”.
2. **Opisy wbudowanych ćwiczeń** nadal mają myślniki we wspólnej bazie; oba klienty pokazują je bez nich (`noDashes`), więc baza zostaje nietknięta.
3. **Gotowy plan z wariantami mówi „Kilka wariantów”** i dla kogo jest; liczby stoją na przełączniku.
4. **Ćwiczenie w dniu planu** pokazuje zdjęcie, nazwę i główne partie, tym samym wierszem co ankieta.

## Konsekwencje

- Komentarze w kodzie i dokumentacja mogą mieć myślniki.
- **Zabezpieczenie:** reguła lintu `no-restricted-syntax` w obu klientach odrzuca taki tekst; `plainText.test.ts` w obu.
