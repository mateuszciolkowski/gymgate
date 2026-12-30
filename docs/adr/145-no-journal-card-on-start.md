---
paths: [frontend/public/polityka-prywatnosci.html, backend/src/modules/activity/activity.start.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 145 — Start Says Nothing About the Journal

Partly supersedes: [ADR 142](142-journal-announced-first.md), point 2.

## Context

The card on Start "Od 7 stycznia zapisujemy, co robisz w GymGate" went live on 30 December 2026. The owner saw it and wants it gone.

## Decision

1. The card is removed from both clients.
2. The privacy policy keeps the journal and its date, and the server still starts writing on 7 January 2027.

## Alternative considered

Shorter words on the card: the owner does not want the information on Start at all.

## Consequences

- § 10 of the policy promises to say so in the service or by e-mail before an important change. With the card gone, only the policy itself says it; an e-mail or another place is the owner's decision.
- **Guardrail:** none, the code is gone.

<!-- PL -->

# ADR 145 — Start nie mówi o dzienniku

Częściowo zastępuje: [ADR 142](142-journal-announced-first.md), punkt 2.

## Kontekst

Karta na Starcie „Od 7 stycznia zapisujemy, co robisz w GymGate” trafiła na produkcję 30 grudnia 2026. Właściciel ją zobaczył i chce, żeby jej nie było.

## Decyzja

1. Karta znika z obu klientów.
2. Polityka prywatności nadal opisuje dziennik i jego datę, a serwer nadal zaczyna zapisywać 7 stycznia 2027.

## Rozważana alternatywa

Krótszy tekst na karcie: właściciel w ogóle nie chce tej informacji na Starcie.

## Konsekwencje

- § 10 polityki obiecuje informację w serwisie lub e-mailem przed istotną zmianą. Bez karty mówi o tym tylko sama polityka; e-mail albo inne miejsce to decyzja właściciela.
- **Zabezpieczenie:** brak, kodu już nie ma.
