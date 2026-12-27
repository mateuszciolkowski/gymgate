---
paths: [frontend/src/components/lifted/ThingPicture.tsx, mobile/src/ui/ThingPicture.tsx, frontend/src/components/lifted/LiftedPicture.tsx, mobile/src/ui/LiftedPicture.tsx, shared/parity/liftedKg.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 121 — The Things Are Cartoons in One Palette

Supersedes ADR 120, point 4.

## Context

The owner saw the drawings made over 3D renders and found them still too realistic. He wants cartoons in one colour scheme.

## Decision

1. **Simple cartoons in the greens of the app**, with a dark green outline, for all eight things and on both themes. No other colours.
2. **Source:** six are recoloured from Microsoft Fluent Emoji (MIT), the washing machine and the Eiffel Tower are our own in the same style. The licence is in `assets/things/CREDITS.md`, so no author stands under the picture any more.

## Consequences

- A new thing needs a drawing in the same style and palette, the same file in both clients.

---

<!-- PL -->

# ADR 121 — Rzeczy to kreskówki w jednej palecie

Zastępuje punkt 4 ADR 120.

## Kontekst

Właściciel zobaczył rysunki zrobione na renderach 3D i uznał, że są nadal zbyt realistyczne. Chce kreskówek w jednej kolorystyce.

## Decyzja

1. **Proste kreskówki w zieleniach aplikacji**, z ciemnozielonym konturem, dla wszystkich ośmiu rzeczy i w obu motywach. Bez innych kolorów.
2. **Źródło:** sześć to przekolorowane Microsoft Fluent Emoji (MIT), a pralka i wieża Eiffla są nasze, w tym samym stylu. Licencja jest w `assets/things/CREDITS.md`, więc pod obrazkiem nie ma już autora.

## Konsekwencje

- Nowa rzecz wymaga rysunku w tym samym stylu i palecie, tego samego pliku w obu klientach.
