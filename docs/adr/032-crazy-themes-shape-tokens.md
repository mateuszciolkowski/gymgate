---
paths: [frontend/src/index.css, frontend/src/hooks/useTheme.ts, frontend/src/features/menu/components/themeOptions.ts, frontend/src/features/menu/components/ThemePicker.tsx, mobile/tools/gen-themes.mjs, mobile/src/theme/**]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-032 – "Crazy Themes": Themes That Also Set Font, Shape and Tiles, Each Dark and Light

## Context

The owner wanted themes with character, not only other colours (2026-12-16). After reviewing proposals in an artifact he chose nine (Grafit, Bursztyn, Łupek, Zeszyt, Beton, Kontrast, Granat, Szwajcar, Talerze), each in a dark and a light variant, shown in their own picker section "Crazy themes" below the seven classic themes. Until now a theme was a set of colour tokens in `frontend/src/index.css`, generated into the app by `mobile/tools/gen-themes.mjs`.

## Decision

1. A theme may also set shape tokens, with defaults in `:root` that keep the classic themes unchanged: `--gg-font-display` and `--gg-font-display-weight` (headings and numbers), `--gg-display-transform`, `--gg-radius-sm/md/lg` (already tokens, #174) and `--gg-radius-tile`, `--gg-card-border-width`, `--gg-shadow` (a hard shadow is allowed), `--gg-tile1..3-bg/-fg/-label` (the three "Twoje ustawienia treningowe" tiles), `--gg-band` (three stripe colours over cards) and `--gg-texture-dot` (a dot pattern on the background).
2. Each crazy theme is two theme ids, `<name>-dark` and `<name>-light`, stored like any theme. `index.css` stays the only source; the generator carries the new tokens into the app.
3. Four fonts are added in both clients, one weight each: Chakra Petch 700, IBM Plex Mono 600, Big Shoulders Display 900, Inter Tight 800 (`@fontsource/*` in the PWA, `@expo-google-fonts/*` in the app). Body text stays DM Sans.

## Alternative considered

- Colour-only themes: the owner rejected them as generic ("slop").
- A separate theme engine per client: two sources of truth would drift; the generator already bridges them.
- Loading fonts on demand: smaller start, but a flash of the wrong font on every start in a crazy theme; four single-weight fonts are small.

## Consequences

- Components that draw cards, tiles, chips, buttons and display numbers read the shape tokens instead of fixed radii, fonts and borders.
- Each client bundle grows by four font files.
- **Guardrail:** `npm run gen:themes -- --check` (generated app themes match `index.css`), the theme tests in both clients and the classic-theme defaults in `:root`.

## Addendum 2026-12-16: controls

Each crazy theme also styles the controls with tokens: `--gg-icon-stroke/cap/join` (icon line, same shapes), `--gg-btn-radius/transform/tracking/font/shadow/border-width`, `--gg-nav-style` (float, bar) with `--gg-nav-indicator` (color, fill, dot, underline, plates) and `--gg-tabs-style` (pill, underline, boxed). The `:root` defaults keep the classic themes and "Własny" as they were. The PWA mirrors the keyword tokens as `data-*` attributes on `<html>`; the app reads them from the generated themes. Tests: `useTheme.controls.test.tsx` (PWA), `BottomBar.test.tsx`, `components.test.tsx`, `icons.test.tsx` (app).

Icon sets: `--gg-icon-set` (default, pixel, sketch, solid, duotone, geometric) picks a drawing of the same ten icons (bottom bar, menu, plus, edit, back, forward, close) from one shared file, `shared/icons/iconSets.json`; the app copies it into `src/ui/iconSets.generated.ts` with `gen:themes`. The theme picker previews show each theme's four bottom-bar icons. Talerze draws its three tiles as round plates (`--gg-tile-aspect: 1`, `--gg-tile-ring`).

<!-- PL -->

# ADR-032 – „Crazy themes”: motywy, które ustawiają też krój, kształt i kafelki, każdy ciemny i jasny

## Kontekst

Właściciel chciał motywów z charakterem, nie tylko innych kolorów (2026-12-16). Po przejrzeniu propozycji w artefakcie wybrał dziewięć (Grafit, Bursztyn, Łupek, Zeszyt, Beton, Kontrast, Granat, Szwajcar, Talerze), każdy w wersji ciemnej i jasnej, w osobnej sekcji wyboru „Crazy themes” pod siedmioma klasycznymi motywami. Dotąd motyw był zestawem tokenów kolorów w `frontend/src/index.css`, generowanym do aplikacji przez `mobile/tools/gen-themes.mjs`.

## Decyzja

1. Motyw może ustawić też tokeny kształtu, z wartościami domyślnymi w `:root`, przy których klasyczne motywy się nie zmieniają: `--gg-font-display` i `--gg-font-display-weight` (nagłówki i liczby), `--gg-display-transform`, `--gg-radius-sm/md/lg` (już tokeny, #174) i `--gg-radius-tile`, `--gg-card-border-width`, `--gg-shadow` (dozwolony twardy cień), `--gg-tile1..3-bg/-fg/-label` (trzy kafelki „Twoje ustawienia treningowe”), `--gg-band` (trzy kolory pasków nad kartami) i `--gg-texture-dot` (wzór kropek na tle).
2. Każdy szalony motyw to dwa identyfikatory, `<name>-dark` i `<name>-light`, zapisywane jak każdy motyw. `index.css` zostaje jedynym źródłem; generator przenosi nowe tokeny do aplikacji.
3. W obu klientach dochodzą cztery kroje, po jednej grubości: Chakra Petch 700, IBM Plex Mono 600, Big Shoulders Display 900, Inter Tight 800 (`@fontsource/*` w PWA, `@expo-google-fonts/*` w aplikacji). Tekst główny zostaje w DM Sans.

## Rozważona alternatywa

- Motywy tylko z kolorów: właściciel odrzucił je jako generyczne („slop”).
- Osobny silnik motywów w każdym kliencie: dwa źródła prawdy by się rozjeżdżały; generator już je łączy.
- Ładowanie krojów na żądanie: mniejszy start, ale przy każdym starcie w szalonym motywie mignięcie złego kroju; cztery kroje po jednej grubości są małe.

## Konsekwencje

- Komponenty rysujące karty, kafelki, chipy, przyciski i liczby czytają tokeny kształtu zamiast stałych promieni, krojów i ramek.
- Paczka każdego klienta rośnie o cztery pliki krojów.
- **Zabezpieczenie:** `npm run gen:themes -- --check` (wygenerowane motywy aplikacji zgodne z `index.css`), testy motywów w obu klientach i domyślne wartości klasycznych motywów w `:root`.

## Uzupełnienie 2026-12-16: kontrolki

Każdy crazy motyw stylizuje też kontrolki tokenami: `--gg-icon-stroke/cap/join` (linia ikon, te same kształty), `--gg-btn-radius/transform/tracking/font/shadow/border-width`, `--gg-nav-style` (float, bar) z `--gg-nav-indicator` (color, fill, dot, underline, plates) i `--gg-tabs-style` (pill, underline, boxed). Wartości domyślne w `:root` zostawiają klasyczne motywy i „Własny” bez zmian. PWA odbija tokeny-słowa jako atrybuty `data-*` na `<html>`; aplikacja czyta je z wygenerowanych motywów. Testy: `useTheme.controls.test.tsx` (PWA), `BottomBar.test.tsx`, `components.test.tsx`, `icons.test.tsx` (aplikacja).

Zestawy ikon: `--gg-icon-set` (default, pixel, sketch, solid, duotone, geometric) wybiera rysunek tych samych dziesięciu ikon (dolny pasek, menu, plus, edycja, wstecz, dalej, zamknij) z jednego wspólnego pliku, `shared/icons/iconSets.json`; aplikacja kopiuje go do `src/ui/iconSets.generated.ts` przez `gen:themes`. Podglądy w wyborze motywu pokazują cztery ikony dolnego paska każdego motywu. Talerze rysuje trzy kafelki jako okrągłe talerze (`--gg-tile-aspect: 1`, `--gg-tile-ring`).
