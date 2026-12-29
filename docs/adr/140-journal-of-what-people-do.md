---
paths: [backend/src/modules/activity/**, backend/src/common/middleware/auth.ts, frontend/src/features/admin/Journal.tsx, frontend/src/features/admin/activityText.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 140 — The Server Keeps a Journal of What People Do, for the Admin

## Context

The owner wants to see in the admin panel everything people do, with filters (#637). The panel's log held only what an admin does.

## Decision

1. The server writes the journal, in one place after sign-in is checked. The clients do not change, so app builds already installed are covered too.
2. An entry is a change (workout, set, exercise, plan, gym, account) or a visit: a request after a break of 30 minutes. Opening single screens is not recorded.
3. An entry has the person, the time, the client and the name of the thing, for a set also its result. Never notes, body weight, phone, e-mail or passwords.
4. Writing happens in the background after a successful answer and can never fail or delay the request.
5. Entries are kept for 90 days, go away with the account and are in the person's data export. The privacy policy (1.9) says so.
6. In the panel "Dziennik" has two views, "Użytkownicy" and "Administratorzy", and filters by person, kind, client and date.
7. The screen joins one person's entries with breaks of up to 45 minutes into one visit: who, when and what in short, with the steps after a tap. The server stores single entries. Filters are in the app's own window, never a system list.

## Alternatives considered

- Events sent by each client: more detail, but new app builds are needed and offline events would need a queue.
- An outside analytics tool: a new processor of personal data, against the privacy policy.
- Database triggers: they do not know who did it from which client.

## Consequences

- One more small write for each change, on the same database connections.
- A new route that changes something needs a line in `activity.actions.ts`, or it is missing from the journal.
- **Guardrail:** `activity.actions.test.ts`, `activity.itest.ts`, `adminPanel.test.tsx`.

<!-- PL -->

# ADR 140 — Serwer prowadzi dziennik tego, co robią ludzie, dla admina

## Kontekst

Właściciel chce widzieć w panelu admina wszystko, co robią ludzie, z filtrami (#637). Dziennik panelu miał tylko to, co robi admin.

## Decyzja

1. Dziennik zapisuje serwer, w jednym miejscu po sprawdzeniu logowania. Klienty się nie zmieniają, więc obejmuje też już zainstalowane wersje aplikacji.
2. Wpis to zmiana (trening, seria, ćwiczenie, plan, siłownia, konto) albo wizyta: żądanie po przerwie 30 minut. Otwieranie pojedynczych ekranów nie jest zapisywane.
3. Wpis ma osobę, czas, klienta i nazwę rzeczy, a przy serii także jej wynik. Nigdy notatek, masy ciała, telefonu, e-maila ani haseł.
4. Zapis idzie w tle po udanej odpowiedzi i nigdy nie psuje ani nie opóźnia żądania.
5. Wpisy są trzymane 90 dni, znikają razem z kontem i są w eksporcie danych tej osoby. Mówi o tym polityka prywatności (1.9).
6. W panelu „Dziennik” ma dwa widoki, „Użytkownicy” i „Administratorzy”, oraz filtry: osoba, rodzaj, klient i data.
7. Ekran łączy wpisy jednej osoby z przerwami do 45 minut w jedną wizytę: kto, kiedy i co w skrócie, a kroki po dotknięciu. Serwer trzyma pojedyncze wpisy. Filtry są we własnym oknie aplikacji, nigdy na liście systemowej.

## Rozważone alternatywy

- Zdarzenia wysyłane przez każdego klienta: więcej szczegółów, ale potrzebne są nowe wersje aplikacji i kolejka dla zdarzeń bez internetu.
- Zewnętrzne narzędzie analityczne: nowy podmiot przetwarzający dane osobowe, wbrew polityce prywatności.
- Wyzwalacze w bazie: nie wiedzą, kto to zrobił i z którego klienta.

## Konsekwencje

- Jeden mały zapis więcej przy każdej zmianie, na tych samych połączeniach z bazą.
- Nowa trasa, która coś zmienia, potrzebuje linii w `activity.actions.ts`, inaczej nie będzie jej w dzienniku.
- **Guardrail:** `activity.actions.test.ts`, `activity.itest.ts`, `adminPanel.test.tsx`.
