---
paths: [frontend/src/index.css, frontend/src/hooks/useTheme.ts, frontend/src/utils/themeMode.ts, frontend/src/features/menu/components/ThemePicker.tsx, frontend/src/features/menu/components/themeOptions.ts, mobile/src/domain/themeMode.ts, mobile/src/theme/ThemeProvider.tsx, mobile/src/features/settings/ThemeSheet.tsx, mobile/src/features/settings/themeOptions.ts, shared/parity/themeMode.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-23
---

# ADR-092 – Every Theme Is a Dark and Light Pair, Picked on One Screen With a Live Preview

Supersedes in part: [ADR 033](033-custom-theme-derived-colours.md) ("Własny" as the first card of the picker).

## Context

The classic dark themes were almost the same black with another accent, cards barely stood out from the background, and records had the accent colour too. Żar had no light version. The picker was a long list split into dark and light. The owner asked for nicer and clearer default themes and approved mockups of the colours and the picker.

## Decision

1. The classic themes keep their ids and names and get new colours: each background has the tint of its theme and cards stand out from it. A light Żar (`ember-light`) is new, so every theme has a dark and a light version.
2. Records have colours of their own, `--gg-medal` and `--gg-medal-bg`. In the calm and "crazy" themes they equal the record colours used so far.
3. The picker shows every theme at once, four in a row, under a live piece of a workout. A tap applies at once and the window stays open; "Gotowe" closes it.
4. "Ciemny | Jasny | Jak telefon" picks the version for all themes. "Jak telefon" is kept on the device (`themeFollowsSystem`) and changes with the phone; the stored `theme` is still a full theme id.
5. "Własny" is a row under the themes that opens its editor. All its options stay.

## Alternative considered

Keeping separate dark and light lists: with pairs it is the same list twice, and "Jak telefon" could not say which theme it goes to.

## Consequences

- Everyone on a classic theme sees new colours after the update, without a setting to go back.
- **Guardrail:** fixtures `themeMode.json`, `themeFallback.json`, `customTheme.json`; the contrast test in `useTheme.test.ts`; `npm run gen:themes -- --check`.

<!-- PL -->

# ADR-092 – Każdy motyw to para ciemny i jasny, wybierana na jednym ekranie z podglądem na żywo

Częściowo zastępuje: [ADR 033](033-custom-theme-derived-colours.md) („Własny” jako pierwsza karta wyboru).

## Kontekst

Klasyczne ciemne motywy były prawie tą samą czernią z innym akcentem, karty słabo odcinały się od tła, a rekordy też miały kolor akcentu. Żar nie miał wersji jasnej. Wybór był długą listą podzieloną na ciemne i jasne. Właściciel poprosił o ładniejsze i czytelniejsze motywy domyślne i zatwierdził makiety kolorów oraz wyboru.

## Decyzja

1. Klasyczne motywy zachowują identyfikatory i nazwy, a dostają nowe kolory: tło każdego ma odcień motywu, a karty się od niego odcinają. Nowy jest jasny Żar (`ember-light`), więc każdy motyw ma wersję ciemną i jasną.
2. Rekordy mają własne kolory, `--gg-medal` i `--gg-medal-bg`. W motywach spokojnych i „crazy” są równe dotychczasowym kolorom rekordu.
3. Wybór pokazuje wszystkie motywy naraz, po cztery w rzędzie, pod żywym fragmentem treningu. Stuknięcie działa od razu, a okno zostaje otwarte; zamyka je „Gotowe”.
4. „Ciemny | Jasny | Jak telefon” wybiera wersję dla wszystkich motywów. „Jak telefon” zapisuje się na urządzeniu (`themeFollowsSystem`) i zmienia się razem z telefonem; zapisany `theme` to nadal pełny identyfikator motywu.
5. „Własny” to wiersz pod motywami, który otwiera swój edytor. Wszystkie jego opcje zostają.

## Rozważana alternatywa

Osobne listy ciemnych i jasnych: przy parach to dwa razy ta sama lista, a „Jak telefon” nie mówiłoby, na który motyw przechodzi.

## Konsekwencje

- Każdy, kto ma motyw klasyczny, zobaczy po aktualizacji nowe kolory, bez ustawienia, które przywraca stare.
- **Zabezpieczenie:** fixture `themeMode.json`, `themeFallback.json`, `customTheme.json`; test kontrastu w `useTheme.test.ts`; `npm run gen:themes -- --check`.
