---
paths: [backend/src/modules/activity/activity.start.ts, backend/src/modules/activity/activity.service.ts, frontend/public/polityka-prywatnosci.html, frontend/src/utils/privacyNews.ts, frontend/src/features/workouts/components/PrivacyNewsCard.tsx, mobile/src/domain/privacyNews.ts, mobile/src/features/workouts/PrivacyNewsCard.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 142 — People Read About the Journal a Week Before It Starts

## Context

The journal of activity (ADR 140) is an important change of the privacy policy, and § 10 of the policy promises to say so in the service or by e-mail before such a change takes effect. The owner agreed to a notice and a later start.

## Decision

1. The server writes the journal from 7 January 2027 (Polish time), the day the policy 1.9 takes effect. A change made offline before that day is left out too.
2. Start in both clients shows a short card about it until "Rozumiem", with a link to the policy. The answer is kept on the device for each account. The card is gone from April 2027.

## Alternative considered

An e-mail to everyone: it reaches also people who do not open the app, but it is a mass mailing for a small change. Releasing at once: against the promise in the policy.

## Consequences

- "Dziennik" in the panel stays empty until that day.
- App builds installed earlier do not show the card; they need a new build.
- **Guardrail:** `activity.itest.ts`, `HomeScreen.test.tsx` in both clients.

<!-- PL -->

# ADR 142 — O dzienniku ludzie czytają tydzień przed jego startem

## Kontekst

Dziennik aktywności (ADR 140) to istotna zmiana polityki prywatności, a § 10 polityki obiecuje poinformować o takiej zmianie w serwisie lub e-mailem, zanim zacznie działać. Właściciel zgodził się na komunikat i późniejszy start.

## Decyzja

1. Serwer zapisuje dziennik od 7 stycznia 2027 (czasu polskiego), czyli od dnia, w którym obowiązuje polityka 1.9. Zmiana zrobiona bez internetu przed tym dniem też jest pomijana.
2. Start w obu klientach pokazuje o tym krótką kartę aż do „Rozumiem”, z linkiem do polityki. Odpowiedź zostaje na urządzeniu, osobno dla każdego konta. Od kwietnia 2027 karty nie ma.

## Rozważona alternatywa

E-mail do wszystkich: dociera też do osób, które nie otwierają aplikacji, ale to masowa wysyłka przy małej zmianie. Wydanie od razu: wbrew obietnicy z polityki.

## Konsekwencje

- „Dziennik” w panelu jest pusty do tego dnia.
- Zainstalowane wcześniej wersje apki nie pokażą karty; potrzebny jest nowy build.
- **Guardrail:** `activity.itest.ts`, `HomeScreen.test.tsx` w obu klientach.
