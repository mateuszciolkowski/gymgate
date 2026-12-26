---
paths: [frontend/src/features/menu/components/MenuScreen.tsx, frontend/src/features/menu/components/TrainingSettingsScreen.tsx, mobile/src/features/settings/SettingsScreen.tsx, mobile/src/features/settings/TrainingSettingsScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR 106 — Settings Say What They Do, in Plain Words

## Context

The owner asked for texts that are short, simple and tell the user what a tap does, above all in settings and tutorials. ADR 054 grouped the settings well, but its names were nouns of the system ("Preferencje", "Sugestie progresu", "Odśwież dane lokalne").

## Decision

1. The groups and their order from ADR 054 stay. Names change: "Preferencje" → "Trening i wygląd", "Motyw kolorystyczny" → "Wygląd", "Odśwież dane lokalne" → "Pobierz dane od nowa", "Eksportuj treningi (CSV)" → "Pobierz treningi"; on the Trening screen "Sugestie progresu" → "Podpowiedzi ciężaru", "Ustawienia sugestii" → "Zasady podpowiedzi", "Timer przerwy" → "Odliczanie przerwy", "Śledzenie wagi" → "Zapisywanie wagi", "Dziennik wagi" → "Twoja waga", "Krok ciężaru" → "Przyciski − i +", "Domyślne" → "Pozostałe".
2. Text rules for both clients: one short sentence; the word the user would say ("trening", not "sesja"; "wysłać", not "zsynchronizować"); "Dotknij", not "Kliknij" (except the desktop plan editor); an error is "Nie udało się …" plus what to do; no dashes as pauses and no gendered forms.
3. A red button is only for what cannot be undone.
4. Partly supersedes ADR 054: the names in its points 1 and 2.

## Alternative considered

Longer descriptions under the old names: more to read, and the name is what the user scans.

## Consequences

- Older ADRs and notes quote the old names; this list maps them.
- Device keys, API and stored data do not change.
- **Guardrail:** headings and row names asserted in `MenuScreen.test.tsx`, `TrainingSettingsScreen.test.tsx` (PWA) and `settings.test.tsx` (app).

<!-- PL -->

# ADR 106 — Ustawienia mówią prostymi słowami, co robią

## Kontekst

Właściciel poprosił o teksty krótkie, proste i mówiące, co się stanie po dotknięciu, przede wszystkim w ustawieniach i samouczkach. ADR 054 dobrze pogrupował ustawienia, ale nazwy były językiem systemu („Preferencje”, „Sugestie progresu”, „Odśwież dane lokalne”).

## Decyzja

1. Grupy i ich kolejność z ADR 054 zostają. Zmieniają się nazwy: „Preferencje” → „Trening i wygląd”, „Motyw kolorystyczny” → „Wygląd”, „Odśwież dane lokalne” → „Pobierz dane od nowa”, „Eksportuj treningi (CSV)” → „Pobierz treningi”; na ekranie Trening „Sugestie progresu” → „Podpowiedzi ciężaru”, „Ustawienia sugestii” → „Zasady podpowiedzi”, „Timer przerwy” → „Odliczanie przerwy”, „Śledzenie wagi” → „Zapisywanie wagi”, „Dziennik wagi” → „Twoja waga”, „Krok ciężaru” → „Przyciski − i +”, „Domyślne” → „Pozostałe”.
2. Zasady tekstów w obu klientach: jedno krótkie zdanie; słowo, którego użyłby użytkownik („trening”, nie „sesja”; „wysłać”, nie „zsynchronizować”); „Dotknij”, nie „Kliknij” (poza edytorem planu na komputerze); błąd to „Nie udało się …” i co zrobić; bez myślników zamiast pauzy i bez form z rodzajem.
3. Czerwony przycisk jest tylko dla tego, czego nie da się cofnąć.
4. Częściowo zastępuje ADR 054: nazwy z punktów 1 i 2.

## Rozważona alternatywa

Dłuższe opisy pod starymi nazwami: więcej czytania, a użytkownik i tak skanuje nazwę.

## Konsekwencje

- Starsze ADR i notatki cytują dawne nazwy; ta lista je tłumaczy.
- Klucze na urządzeniu, API i zapisane dane się nie zmieniają.
- **Guardrail:** nagłówki i nazwy wierszy sprawdzane w `MenuScreen.test.tsx`, `TrainingSettingsScreen.test.tsx` (PWA) i `settings.test.tsx` (apka).
