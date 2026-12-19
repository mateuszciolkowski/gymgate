---
paths: [frontend/src/index.css, frontend/src/hooks/useTheme.ts, frontend/src/styles/skins/bursztyn.css, frontend/src/styles/skins/talerze.css, frontend/src/features/menu/components/themeOptions.ts, mobile/src/theme/ThemeProvider.tsx, mobile/src/theme/themes.generated.ts, mobile/src/features/settings/themeOptions.ts, shared/parity/themeFallback.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-042 – Retire Five Crazy Themes and Calm Three Others

Partly supersedes [ADR 032](032-crazy-themes-shape-tokens.md): its nine crazy themes become four, and the display fonts used only by the removed ones are dropped. Its shape and token mechanism stands.

## Context

Owner's review of screenshots of every theme on 2026-12-19. Some themes were not wanted, three others had a look the owner disliked.

## Decision

1. **Removed in both clients:** the five bases Łupek (`lupek`), Zeszyt (`zeszyt`), Beton (`beton`), Kontrast (`kontrast`) and Szwajcar (`szwajcar`), each in `-dark` and `-light`: colour variables, skins, picker cards, shape/typography entries, and the fonts used only by them (IBM Plex Mono, Big Shoulders Display, Inter Tight; packages removed).
2. **Stored id fallback** (`resolveTheme`, PWA and app, `shared/parity/themeFallback.json`): a removed `<base>-dark` becomes `dark` (Szmaragd), a removed `<base>-light` becomes `light` (Mięta); unknown ids keep falling back to `dark`.
3. **Restyled:** `grafit-dark` is near-black (bg `#0A0A0A`, surfaces `#121212` / `#1A1A1A` / `#232323`, same lime accent); `bursztyn-dark` and `-light` lose every glow, scanline and gradient and use flat solid surfaces (amber, font and shapes stay); `talerze-dark` and `-light` are calmer: muted plate colours, used only as small markers, the three hero tiles and a thin timer rim, green stays the one main accent.
4. **Kept unchanged:** `dark`, `steel`, `ember`, `violet`, `light`, `sky`, `blossom`, `grafit-light`, `granat-dark`, `granat-light`.

Final ids: `dark, steel, ember, violet, light, sky, blossom`, `grafit-dark/-light`, `bursztyn-dark/-light`, `granat-dark/-light`, `talerze-dark/-light` (plus `custom`).

## Alternative considered

- Keep the removed themes hidden: dead CSS, fonts and tests in both clients for nothing.
- Map a removed theme to its nearest crazy relative: the owner asked for the plain dark / light themes.

## Consequences

- Smaller bundles (three font families fewer in each client); a device with a removed theme opens in `dark` / `light` and the choice is rewritten on the next change.
- The `sketch` and `geometric` icon sets in `shared/icons/iconSets.json` are no longer used by any theme.
- **Guardrail:** `shared/parity/themeFallback.json` run by both parity suites; theme tests of both clients enumerate the new list; `npm run gen:themes -- --check` in the app.

<!-- PL -->

# ADR-042 – Wycofanie pięciu motywów crazy i uspokojenie trzech

Częściowo zastępuje [ADR 032](032-crazy-themes-shape-tokens.md): dziewięć motywów crazy zostaje czterema, a kroje używane tylko przez usunięte znikają. Mechanizm tokenów kształtu zostaje.

## Kontekst

Przegląd zrzutów ekranu wszystkich motywów przez właściciela 2026-12-19. Część motywów była niechciana, a trzy inne miały wygląd, który się nie podobał.

## Decyzja

1. **Usunięte w obu klientach:** pięć motywów Łupek (`lupek`), Zeszyt (`zeszyt`), Beton (`beton`), Kontrast (`kontrast`) i Szwajcar (`szwajcar`), każdy w wariancie `-dark` i `-light`: zmienne kolorów, skórki, karty w wyborze motywu, wpisy kształtu i typografii oraz kroje używane tylko przez nie (IBM Plex Mono, Big Shoulders Display, Inter Tight; pakiety usunięte).
2. **Zastępowanie zapisanego motywu** (`resolveTheme`, PWA i apka, `shared/parity/themeFallback.json`): usunięty `<base>-dark` zamienia się w `dark` (Szmaragd), usunięty `<base>-light` w `light` (Mięta); nieznane id nadal dają `dark`.
3. **Przerobione:** `grafit-dark` jest prawie czarny (tło `#0A0A0A`, powierzchnie `#121212` / `#1A1A1A` / `#232323`, ten sam limonkowy akcent); `bursztyn-dark` i `-light` tracą każdą poświatę, linie skanowania i gradient, mają płaskie jednolite powierzchnie (bursztyn, krój i kształty zostają); `talerze-dark` i `-light` są spokojniejsze: stonowane kolory talerzy tylko jako małe znaczniki, trzy kafle na ekranie głównym i cienki rant timera, zieleń jest jedynym głównym akcentem.
4. **Bez zmian:** `dark`, `steel`, `ember`, `violet`, `light`, `sky`, `blossom`, `grafit-light`, `granat-dark`, `granat-light`.

Końcowa lista id: `dark, steel, ember, violet, light, sky, blossom`, `grafit-dark/-light`, `bursztyn-dark/-light`, `granat-dark/-light`, `talerze-dark/-light` (oraz `custom`).

## Rozważona alternatywa

- Zostawić usunięte motywy ukryte: martwy CSS, kroje i testy w obu klientach bez pożytku.
- Mapować usunięty motyw na najbliższy crazy: właściciel chciał zwykłych motywów ciemnego i jasnego.

## Konsekwencje

- Mniejsze paczki (w każdym kliencie o trzy rodziny krojów mniej); urządzenie z usuniętym motywem startuje w `dark` / `light`, a wybór zapisuje się na nowo przy następnej zmianie.
- Zestawy ikon `sketch` i `geometric` w `shared/icons/iconSets.json` nie są już używane przez żaden motyw.
- **Strażnik:** `shared/parity/themeFallback.json` uruchamiany przez oba zestawy parytetu; testy motywów w obu klientach wyliczają nową listę; `npm run gen:themes -- --check` w apce.
