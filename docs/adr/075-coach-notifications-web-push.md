---
paths: [backend/src/modules/push/**, frontend/src/utils/push.ts, frontend/public/push-sw.js, frontend/src/features/coach/PushRow.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-22
---

# ADR-075 – Phone Notifications About a Coach's Change Are Empty Web Push Signals

## Context

A trainee learns about a changed plan only after opening GymGate (ADR 074). The owner asked for phone notifications (stage 3). Both clients would need a push channel: the PWA has Web Push, the native app needs Apple's push entitlement, which a free Apple ID cannot sign.

## Decision

1. **Web Push in the PWA, no library and no push company of ours.** The server signs a VAPID request with Node's `crypto` and calls the address the browser gave.
2. **The signal is empty.** The text is fixed in `push-sw.js` ("Trener zmienił Twój plan"). No plan, name or exercise passes through Google, Apple or Mozilla, and no payload encryption is needed. What changed is read in the app (the notice of ADR 074).
3. **Off until asked for.** The switch is in Settings, only for somebody with a coach; the browser's question appears only after a tap.
4. **One browser, one person.** Logging out, or signing in as somebody else, ends the subscription on that device. The app gives its address to the server again every time it opens, because the server or the browser may have dropped it.
5. **One secret, `VAPID_PRIVATE_KEY`.** The public key is derived from it. Without it the server offers nothing and the clients show no switch.
6. **Never in the way.** The signal is sent after the coach's change is saved and is not waited for; a failure is not retried. Only addresses of known push services over https are accepted, because the server calls them.
7. **No push in the native app** until there is a paid Apple Developer account; `push_devices.kind` leaves room for it.

## Alternatives considered

- The `web-push` package: brings payload encryption we do not need.
- Firebase or OneSignal: another company gets the users' identifiers.
- An e-mail for every change: no setup for the person, but easy to miss and hard to switch off.

## Consequences

- On an iPhone it works only from the icon on the home screen; the switch explains it.
- Losing or changing the key turns notifications off for everybody until they switch them on again. Servers that share a database need the same key.
- A lost phone keeps showing the fixed text until somebody else signs in there; a password change does not stop it. The text says nothing personal.
- **Guardrail:** `push.itest.ts` (addresses, accounts, signature, failures), `push.test.ts` (states, shared phone, service worker).

<!-- PL -->

# ADR-075 – Powiadomienia o zmianie trenera to puste sygnały Web Push

## Kontekst

Podopieczny dowiaduje się o zmianie planu dopiero po otwarciu GymGate (ADR 074). Właściciel poprosił o powiadomienia na telefon (etap 3). Oba klienty potrzebują kanału: PWA ma Web Push, a aplikacja natywna wymaga uprawnienia Apple do powiadomień, którego darmowe Apple ID nie może podpisać.

## Decyzja

1. **Web Push w PWA, bez biblioteki i bez własnego pośrednika.** Serwer podpisuje żądanie VAPID modułem `crypto` z Node i woła adres podany przez przeglądarkę.
2. **Sygnał jest pusty.** Tekst jest stały, w `push-sw.js` („Trener zmienił Twój plan”). Żaden plan, imię ani ćwiczenie nie przechodzi przez Google, Apple ani Mozillę i nie trzeba szyfrować treści. Co się zmieniło, czyta się w aplikacji (wiadomość z ADR 074).
3. **Wyłączone, dopóki ktoś nie poprosi.** Przełącznik jest w Ustawieniach, tylko dla osoby z trenerem; pytanie przeglądarki pojawia się dopiero po dotknięciu.
4. **Jedna przeglądarka, jedna osoba.** Wylogowanie albo zalogowanie kogoś innego kończy subskrypcję na tym urządzeniu. Aplikacja przy każdym otwarciu podaje serwerowi swój adres jeszcze raz, bo serwer albo przeglądarka mogły go zgubić.
5. **Jeden sekret, `VAPID_PRIVATE_KEY`.** Klucz publiczny jest z niego wyliczany. Bez niego serwer niczego nie proponuje, a klienty nie pokazują przełącznika.
6. **Nigdy nie przeszkadza.** Sygnał idzie po zapisaniu zmiany trenera i nikt na niego nie czeka; nieudany nie jest ponawiany. Przyjmowane są tylko adresy znanych usług powiadomień po https, bo serwer sam je woła.
7. **Bez powiadomień w aplikacji natywnej**, dopóki nie ma płatnego konta Apple Developer; `push_devices.kind` zostawia na nie miejsce.

## Rozważone alternatywy

- Pakiet `web-push`: wnosi szyfrowanie treści, którego nie potrzebujemy.
- Firebase albo OneSignal: kolejna firma dostaje identyfikatory użytkowników.
- E-mail o każdej zmianie: nic nie trzeba włączać, ale łatwo go przeoczyć i trudno wyłączyć.

## Konsekwencje

- Na iPhonie działa tylko z ikony na ekranie początkowym; przełącznik to wyjaśnia.
- Utrata albo zmiana klucza wyłącza powiadomienia wszystkim, dopóki nie włączą ich ponownie. Serwery ze wspólną bazą muszą mieć ten sam klucz.
- Zgubiony telefon dalej pokazuje stały tekst, dopóki nie zaloguje się na nim ktoś inny; zmiana hasła tego nie kończy. W tekście nie ma nic osobistego.
- **Zabezpieczenie:** `push.itest.ts` (adresy, konta, podpis, awarie), `push.test.ts` (stany, wspólny telefon, service worker).
