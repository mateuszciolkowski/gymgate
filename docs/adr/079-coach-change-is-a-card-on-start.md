---
paths: [frontend/src/features/coach/useCoachNotices.ts, frontend/src/features/coach/PlanChangedCard.tsx, mobile/src/features/coach/PlanChangedCard.tsx, mobile/src/features/coach/coachStore.ts]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-22
---

# ADR-079 – A Coach's Change Is a Card on Start, Without Phone Notifications

Supersedes [ADR 075](075-coach-notifications-web-push.md) as a whole and [ADR 074](074-coach-and-trainees.md) in part (the window with the changes).

## Context

A coach's change opened a window over the app, and the PWA could also send a phone notification (ADR 075), which needed a secret key on every server, a switch in Settings and, on an iPhone, the icon on the home screen. The owner found that too much for what it gives and asked for a mark on the start screen that the plan changed, with one button to accept it.

## Decision

1. **A small card on Start** in both clients: "Trener zmienił Twój plan", the coach's name, "Zobacz zmiany" and "Akceptuj". No window opens by itself.
2. **"Akceptuj" means "seen".** The plan changes at once, as before; there is no refusing. Accepting on one device closes the card everywhere.
3. **No card during a workout**; it shows once the workout ends.
4. **Phone notifications are removed**: the `/api/push` endpoints, `VAPID_PRIVATE_KEY`, the switch and the service worker part. They were never turned on, because no server had the key.
5. **The empty table `push_devices` stays** until the owner agrees to drop it: development and production share one database.

## Alternatives considered

- The plan changes only after the trainee accepts it: a trainee who skips the card would train by the old plan without the coach knowing, and both clients would need two versions of a plan side by side.

## Consequences

- A trainee who does not open GymGate does not know about a change.
- **Guardrail:** `coach.test.tsx` in both clients.

<!-- PL -->

# ADR-079 – Zmiana trenera to karta na Starcie, bez powiadomień na telefon

Zastępuje w całości [ADR 075](075-coach-notifications-web-push.md), a w części [ADR 074](074-coach-and-trainees.md) (okno ze zmianami).

## Kontekst

Zmiana trenera otwierała okno na aplikacji, a PWA mogła też wysłać powiadomienie na telefon (ADR 075), co wymagało tajnego klucza na każdym serwerze, przełącznika w Ustawieniach, a na iPhonie ikony na ekranie początkowym. Właściciel uznał, że to za dużo jak na to, co daje, i poprosił o znak na ekranie startu, że plan się zmienił, z jednym przyciskiem akceptacji.

## Decyzja

1. **Mała karta na Starcie** w obu klientach: „Trener zmienił Twój plan”, imię i nazwisko trenera, „Zobacz zmiany” i „Akceptuj”. Żadne okno nie otwiera się samo.
2. **„Akceptuj” znaczy „widziałem”.** Plan zmienia się od razu, jak dotąd; odrzucić się nie da. Akceptacja na jednym urządzeniu zamyka kartę wszędzie.
3. **W trakcie treningu karty nie ma**; pokazuje się po jego zakończeniu.
4. **Powiadomienia na telefon są usunięte**: endpointy `/api/push`, `VAPID_PRIVATE_KEY`, przełącznik i część service workera. Nigdy nie były włączone, bo żaden serwer nie miał klucza.
5. **Pusta tabela `push_devices` zostaje**, dopóki właściciel nie zgodzi się jej usunąć: dev i produkcja mają jedną bazę.

## Rozważane alternatywy

- Plan zmienia się dopiero po akceptacji: podopieczny, który pominie kartę, ćwiczyłby według starego planu bez wiedzy trenera, a oba klienty musiałyby trzymać obok siebie dwie wersje planu.

## Konsekwencje

- Podopieczny, który nie otwiera GymGate, nie wie o zmianie.
- **Zabezpieczenie:** `coach.test.tsx` w obu klientach.
