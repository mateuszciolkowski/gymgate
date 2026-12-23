---
paths: [frontend/src/utils/homeHints.ts, mobile/src/domain/homeHints.ts, frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx, shared/parity/homeHints.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-23
---

# ADR-088 – The Drop Note Is Calm and Names the Weight to Go Back To

Supersedes in part: [ADR 062](062-achievements-and-drop-note.md) (point 4: the error colour and the text of the drop note).

## Context

"Ostatnio słabiej" on Start was tinted with the theme's error colour, as the owner first asked. In use it read as an application error, while its text was meant to comfort. The review of 2026-12-22 (#476) proposed a neutral card with something to do next, and the owner agreed.

## Decision

1. The note looks like the other hint cards: neutral background, border and title, in both clients.
2. The text ends with the weight of the session before: "75 kg, wcześniej 80 kg. Gorszy dzień zdarza się każdemu, następnym razem możesz wrócić do 80 kg.".
3. When the note shows, and for which exercise, stays as in ADR 062.

## Alternative considered

Taking the weight from the progression suggestions: they say nothing after a worse session on purpose, so the note would never have a weight.

## Consequences

- No red on Start unless something is really wrong.
- **Guardrail:** `shared/parity/homeHints.json` (`dip`) in both parity suites; `HomeScreen.test.tsx` in both clients checks the colour.

<!-- PL -->

# ADR-088 – Notatka o spadku jest spokojna i podaje ciężar, do którego wrócić

Częściowo zastępuje: [ADR 062](062-achievements-and-drop-note.md) (punkt 4: kolor błędu i tekst notatki o spadku).

## Kontekst

„Ostatnio słabiej” na Starcie miało kolor błędu z motywu, tak jak właściciel najpierw poprosił. W użyciu wyglądało jak błąd aplikacji, choć tekst miał pocieszać. Przegląd z 2026-12-22 (#476) zaproponował neutralną kartę z podpowiedzią, co dalej, a właściciel się zgodził.

## Decyzja

1. Notatka wygląda jak pozostałe karty podpowiedzi: neutralne tło, ramka i tytuł, w obu klientach.
2. Tekst kończy się ciężarem z wcześniejszego treningu: „75 kg, wcześniej 80 kg. Gorszy dzień zdarza się każdemu, następnym razem możesz wrócić do 80 kg.”.
3. Kiedy notatka się pokazuje i dla którego ćwiczenia, zostaje jak w ADR 062.

## Rozważana alternatywa

Ciężar z sugestii progresji: po gorszym treningu celowo nic nie mówią, więc notatka nigdy nie miałaby ciężaru.

## Konsekwencje

- Na Starcie nie ma czerwieni, jeśli nic złego się nie dzieje.
- **Zabezpieczenie:** `shared/parity/homeHints.json` (`dip`) w obu zestawach parity; `HomeScreen.test.tsx` w obu klientach sprawdza kolor.
