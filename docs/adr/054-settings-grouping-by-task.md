---
paths: [frontend/src/features/menu/components/MenuScreen.tsx, frontend/src/features/menu/components/TrainingSettingsScreen.tsx, mobile/src/features/settings/SettingsScreen.tsx, mobile/src/features/settings/TrainingSettingsScreen.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR 054 — Settings Grouped by What the User Is Doing

## Context

ADR 053 split settings into sections, but the owner found the split unclear (#399): the PWA had a "Konto" section with a single "Konto" row right under the profile card, "Dane i aplikacja" mixed the user's data with the app version, and on the Trening screen the default gym sat under "Cele" while the rest timer shared a section with progression suggestions.

## Decision

1. **Main settings screen:** "Preferencje" (Trening, Motyw kolorystyczny), "Twoje dane" (CSV export, local refresh), "Aplikacja" (update check or version; in the app also Regulamin and Polityka prywatności), then logout. In the PWA the profile card itself opens the Konto screen (with a "Konto: profil, hasło, e-mail" line and a chevron) and there is no separate Konto section; the app keeps its inline "Konto" section between Preferencje and Twoje dane.
2. **Trening screen:** "Podpowiedzi" (Sugestie progresu, its settings, "Sugestie korzystają z wagi"), "Przerwa" (Timer przerwy, length, end sound in the PWA), "Cel i waga" (weekly goal, "Śledzenie wagi", "Dziennik wagi"), "Domyślne" (default gym, weight step, body map).
3. Supersedes ADR 053 points 1 and 2 (section names and membership only); the weight tracking rules of ADR 053 stay.

## Alternative considered

Keeping ADR 053's sections and only renaming them: the lone Konto row and the mixed sections would stay.

## Consequences

- Each section holds one kind of thing, and the account is one tap from the profile card.
- **Guardrail:** section headings asserted in `MenuScreen.test.tsx`, `TrainingSettingsScreen.test.tsx` (PWA) and `settings.test.tsx` (app).

<!-- PL -->

# ADR 054 — Ustawienia pogrupowane według tego, co robi użytkownik

## Kontekst

ADR 053 podzielił ustawienia na sekcje, ale właściciel uznał podział za niejasny (#399): w PWA pod kartą profilu była sekcja „Konto” z jednym wierszem „Konto”, „Dane i aplikacja” mieszały dane użytkownika z wersją aplikacji, a na ekranie Trening siłownia domyślna była w „Cele”, a timer przerwy w jednej sekcji z sugestiami progresu.

## Decyzja

1. **Główny ekran ustawień:** „Preferencje” (Trening, Motyw kolorystyczny), „Twoje dane” (eksport CSV, odświeżenie danych lokalnych), „Aplikacja” (sprawdzenie aktualizacji albo wersja; w apce też Regulamin i Polityka prywatności), potem wylogowanie. W PWA sama karta profilu otwiera ekran Konto (z linią „Konto: profil, hasło, e-mail” i strzałką) i nie ma osobnej sekcji Konto; apka zostawia sekcję „Konto” z wierszami między Preferencjami a Twoimi danymi.
2. **Ekran Trening:** „Podpowiedzi” (Sugestie progresu, ich ustawienia, „Sugestie korzystają z wagi”), „Przerwa” (Timer przerwy, czas, w PWA dźwięk na koniec), „Cel i waga” (cel tygodniowy, „Śledzenie wagi”, „Dziennik wagi”), „Domyślne” (siłownia domyślna, krok ciężaru, sylwetka).
3. Zastępuje punkty 1 i 2 ADR 053 (tylko nazwy i skład sekcji); zasady śledzenia wagi z ADR 053 zostają.

## Rozważona alternatywa

Zostawić sekcje z ADR 053 i tylko zmienić nazwy: samotny wiersz Konto i mieszane sekcje by zostały.

## Konsekwencje

- Każda sekcja trzyma jeden rodzaj rzeczy, a konto jest jedno dotknięcie od karty profilu.
- **Guardrail:** nagłówki sekcji sprawdzane w `MenuScreen.test.tsx`, `TrainingSettingsScreen.test.tsx` (PWA) i `settings.test.tsx` (apka).
