---
paths: [frontend/src/utils/customTheme.ts, mobile/src/domain/customTheme.ts, shared/parity/customTheme.json, frontend/src/hooks/useTheme.ts, frontend/src/features/menu/components/ThemePicker.tsx, mobile/src/theme/**]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-033 – "Własny" Theme: Colours Derived From a Chosen Accent

## Context

The owner wants the classic themes to stay and to add one theme the user builds from a palette (2026-12-16). Fixed themes are hand-made colour sets in `frontend/src/index.css` ([ADR 032](032-crazy-themes-shape-tokens.md)); a user-made one cannot be hand-checked for contrast.

## Decision

1. A theme `custom` ("Własny") is the first card of the classic themes, above "Ciemne" and "Jasne". Its settings are mode (dark or light), any accent colour (a saturation/value palette with a hue strip, a hex field, and twelve presets `CUSTOM_ACCENTS` as a quick pick) and whether the background takes a hint of the accent; stored on the device under `customTheme`. `hsvToHex` and `hexToHsv` in the same shared module drive the palette.
2. `customThemeColors(settings)` derives every colour token in one shared module (`frontend/src/utils/customTheme.ts` = `mobile/src/domain/customTheme.ts`). It moves lightness until text, muted text and accent text reach 4.5:1 on the background and surfaces and the button label reaches 4.5:1 on the accent; the active-workout colour stays the classic amber.
3. Shadows, radii and fonts are those of the classic theme of the same mode. The PWA sets the tokens as inline CSS variables on `<html>`; the app builds the theme object at run time.

## Alternative considered

- A free colour picker for every token: easy to make unreadable, and the app has no native colour picker.
- Only the twelve presets: the owner asked for any colour (2026-12-16); the derivation stays readable for any `#RRGGBB` (checked on 3000 random colours in both modes).

## Consequences

- A user can pick a colour the fixed themes do not have without breaking readability.
- **Guardrail:** `shared/parity/customTheme.json` (all 48 preset combinations and the parsing), run by both clients, plus the contrast test over the presets.

<!-- PL -->

# ADR-033 – Motyw „Własny”: kolory liczone z wybranego akcentu

## Kontekst

Właściciel chce, żeby klasyczne motywy zostały, i chce dodać jeden motyw, który użytkownik składa z palety (2026-12-16). Stałe motywy to ręcznie dobrane zestawy kolorów w `frontend/src/index.css` ([ADR 032](032-crazy-themes-shape-tokens.md)); motywu złożonego przez użytkownika nie da się sprawdzić ręcznie pod kątem kontrastu.

## Decyzja

1. Motyw `custom` („Własny”) to pierwsza karta klasycznych motywów, nad „Ciemne” i „Jasne”. Jego ustawienia to tryb (ciemny lub jasny), dowolny kolor akcentu (paleta nasycenia i jasności z paskiem odcienia, pole kodu koloru i dwanaście gotowych `CUSTOM_ACCENTS` jako szybki wybór) i to, czy tło dostaje odcień akcentu; zapisane na urządzeniu pod `customTheme`. Paletą sterują `hsvToHex` i `hexToHsv` z tego samego wspólnego modułu.
2. `customThemeColors(settings)` liczy każdy token koloru we wspólnym module (`frontend/src/utils/customTheme.ts` = `mobile/src/domain/customTheme.ts`). Przesuwa jasność, aż tekst, tekst wyciszony i tekst akcentu osiągną 4,5:1 na tle i powierzchniach, a napis na przycisku 4,5:1 na akcencie; kolor trwającego treningu zostaje klasycznym bursztynem.
3. Cienie, zaokrąglenia i kroje są te same co w klasycznym motywie tego samego trybu. PWA ustawia tokeny jako zmienne CSS na `<html>`; aplikacja buduje obiekt motywu w trakcie działania.

## Rozważona alternatywa

- Dowolny wybór koloru dla każdego tokenu: łatwo o nieczytelny motyw, a aplikacja nie ma natywnego wyboru koloru.
- Tylko dwanaście gotowych akcentów: właściciel chciał dowolnego koloru (2026-12-16); wyliczenie zostaje czytelne dla każdego `#RRGGBB` (sprawdzone na 3000 losowych kolorach w obu trybach).

## Konsekwencje

- Użytkownik może wybrać kolor, którego stałe motywy nie mają, bez utraty czytelności.
- **Zabezpieczenie:** `shared/parity/customTheme.json` (wszystkie 48 kombinacji gotowych akcentów i odczyt ustawień), uruchamiane przez oba klienty, oraz test kontrastu dla gotowych akcentów.
