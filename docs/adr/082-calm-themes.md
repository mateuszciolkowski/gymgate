---
paths: [frontend/src/index.css, frontend/src/hooks/useTheme.ts, frontend/src/features/menu/components/themeOptions.ts, frontend/src/features/menu/components/ThemePicker.tsx, mobile/tools/gen-themes.mjs, mobile/src/features/settings/themeOptions.ts, mobile/src/features/settings/ThemeSheet.tsx, shared/parity/themeFallback.json]
owner: "@mateuszciolkowski"
status: accepted
---
# ADR-082 – Four Calm Themes, Each Dark and Light

Adds to ADR 032 and ADR 042; supersedes nothing.

## Context

The owner asked for about four new colour themes, as intuitive and pleasant to use as possible (2026-12-22), and left the choice to the agent. The classic dark themes share one near-black base and differ mostly by accent; the crazy ones change fonts and shapes. ADR 042 records the owner's taste: flat, calm, solid surfaces, no glow or gradient. ADR 032 records that a theme which is only another accent colour reads as generic.

## Decision

1. Four new bases in both clients, each `<base>-dark` and `<base>-light`: `kreda` (Kreda: charcoal board, white chalk for the action, yellow chalk for accent text; in the light one paper, ink and a blue pen), `las` (Las: pine green surfaces and honey; linen and pine), `piernik` (Piernik: chocolate and cinnamon; cream and cinnamon) and `fiord` (Fiord: deep sea blue and ice; cold white and petrol).
2. The surfaces carry the colour, not only the accent. A running workout has its own contrasting colour in every theme.
3. They change colours, radii, the active tab marker and, in Las, the icon set. Text stays DM Sans everywhere, without uppercase, bands or textures, so nothing has to be learned again. They do not get the `gg-crazy` class or a skin file.
4. The picker shows them in their own section "Spokojne", right under "Własny" (which stays first, ADR 033) and above "Ciemne", on the same card with the "Ciemny | Jasny" switch as the crazy themes.

## Alternative considered

- Four more single classic themes: only new accents on the same near-black base, which ADR 032 already rejected.
- Adding them to "Crazy themes": the name promises a loud look; these are the opposite.
- The unused `sketch` and `geometric` icon sets: they belonged to themes the owner retired in ADR 042, and familiar icons are faster to read.

## Consequences

- 23 generated themes plus "Własny"; no new font or package.
- **Guardrail:** `useTheme.test.ts` checks 4.5:1 for every theme, the app's `themes.test.ts` checks the list, the shape rules above and that the generated file is fresh, and `shared/parity/themeFallback.json` runs in both clients.

<!-- PL -->
# ADR-082 – Cztery spokojne motywy, każdy ciemny i jasny

Uzupełnia ADR 032 i ADR 042; niczego nie zastępuje.

## Kontekst

Właściciel poprosił o około cztery nowe motywy kolorystyczne, jak najbardziej intuicyjne i przyjemne w używaniu (2026-12-22), a wybór zostawił agentowi. Klasyczne ciemne motywy mają wspólne, prawie czarne tło i różnią się głównie akcentem; motywy crazy zmieniają kroje i kształty. ADR 042 zapisuje gust właściciela: płasko, spokojnie, jednolite powierzchnie, bez poświaty i gradientów. ADR 032 zapisuje, że motyw będący tylko innym akcentem wygląda generycznie.

## Decyzja

1. Cztery nowe bazy w obu klientach, każda jako `<base>-dark` i `<base>-light`: `kreda` (Kreda: grafitowa tablica, biała kreda dla akcji, żółta dla tekstu w akcencie; w jasnym papier, tusz i niebieski długopis), `las` (Las: sosnowa zieleń i miód; len i sosna), `piernik` (Piernik: czekolada i cynamon; krem i cynamon) oraz `fiord` (Fiord: głęboki morski błękit i lód; chłodna biel i petrol).
2. Kolor niosą powierzchnie, nie tylko akcent. Trwający trening ma w każdym motywie własny, kontrastowy kolor.
3. Zmieniają kolory, promienie, znacznik aktywnej zakładki, a w Lesie też zestaw ikon. Tekst wszędzie zostaje w DM Sans, bez wielkich liter, pasków i tekstur, więc niczego nie trzeba uczyć się od nowa. Nie dostają klasy `gg-crazy` ani pliku skórki.
4. Wybór motywu pokazuje je w osobnej sekcji „Spokojne”, zaraz pod „Własnym” (który zostaje pierwszy, ADR 033) i nad „Ciemnymi”, na tej samej karcie z przełącznikiem „Ciemny | Jasny” co motywy crazy.

## Rozważona alternatywa

- Cztery kolejne pojedyncze motywy klasyczne: tylko nowe akcenty na tym samym prawie czarnym tle, co ADR 032 już odrzucił.
- Dodanie ich do „Crazy themes”: ta nazwa obiecuje głośny wygląd, a te są odwrotne.
- Nieużywane zestawy ikon `sketch` i `geometric`: należały do motywów wycofanych przez właściciela w ADR 042, a znajome ikony czyta się szybciej.

## Konsekwencje

- 23 generowane motywy i „Własny”; bez nowego kroju i pakietu.
- **Zabezpieczenie:** `useTheme.test.ts` sprawdza 4,5:1 w każdym motywie, `themes.test.ts` apki sprawdza listę, powyższe zasady kształtu i świeżość wygenerowanego pliku, a `shared/parity/themeFallback.json` działa w obu klientach.
