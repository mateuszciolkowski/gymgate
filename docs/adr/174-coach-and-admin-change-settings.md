---
paths: [backend/src/modules/coach/clientSettings.service.ts, backend/src/modules/admin/admin.service.ts, frontend/src/features/coach/ClientSettings.tsx, frontend/src/features/coach/usePersonSettings.ts, frontend/src/features/coach/SettingsChangedCard.tsx, frontend/src/utils/personSettings.ts, mobile/src/features/coach/ClientSettings.tsx, mobile/src/features/coach/usePersonSettings.ts, mobile/src/features/coach/SettingsChangedCard.tsx, mobile/src/domain/personSettings.ts, shared/parity/personSettings.json, shared/parity/hintSettings.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-01
---

# ADR 174 — A Coach and an Admin Change Another Person's Training Settings

Extends [ADR 074](074-coach-and-trainees.md) and ADR 108 from plans to settings. Supersedes in [ADR 149](149-hint-settings-on-the-account.md) point 3: an account with hint settings no longer wins as a whole on the first adoption.

## Context

The owner wants to turn on hints, reserve, rest and the other training settings for a person, as a coach and as an admin. The person may change everything back. A coach's change is shown to them, an admin's change is not.

## Decision

1. **One path on the server** for both (`clientSettings.service.ts`): it authorizes, changes only what was sent, and leaves a trace in the same transaction. Hints, training settings, the weekly goal and the settings of one exercise go through it.
2. **The trace differs.** A coach leaves the person a message, `coach_settings_notices`. An admin leaves only an `admin_log` entry, `SETTINGS_CHANGED`, with every value before and after.
3. **Every choice is saved at once**, in place, without a "Save" button and without windows, as in the person's own settings.
4. **One card, however many taps.** An unread message of the same coach is replaced by a new one that joins both; a setting put back disappears from it. The new one has its own id, so accepting the older never hides a later change. The admin's changes of one person within 10 minutes are one entry.
5. **Nothing of the device is lost.** On the first adoption the device sends the hint settings the account does not have (`missingHints`), so a coach's single change does not erase the person's own.
6. The last change to arrive wins, as between two devices of one person.

## Alternatives considered

- A "Save" button that gathers changes: one message by itself, but one more step, and a lost draft after leaving the tab.
- A new `kind` in `coach_plan_notices`: installed apps read those rows as plans.
- Showing an admin's change too: the owner decided against it. The privacy policy says an admin may do it.

## Consequences

- The coach sees the defaults until the person's device has sent its settings; the tab says so.
- An app that was not updated takes over the hints and the goal, but shows no card.
- **Guardrail:** `clientSettings.itest.ts`, `personSettings.json` and `missing` in `hintSettings.json` in both parity suites, `clientSettings.test.tsx` (PWA), `coachPanel.test.tsx` and `coach.test.tsx` (app).

<!-- PL -->

# ADR 174 — Trener i admin zmieniają ustawienia treningu innej osoby

Rozszerza [ADR 074](074-coach-and-trainees.md) i ADR 108 z planów na ustawienia. Zastępuje w [ADR 149](149-hint-settings-on-the-account.md) punkt 3: konto z ustawieniami podpowiedzi nie wygrywa już w całości przy pierwszym przejęciu.

## Kontekst

Właściciel chce włączać innej osobie podpowiedzi, zapas, przerwę i pozostałe ustawienia treningu, jako trener i jako admin. Ta osoba może wszystko zmienić z powrotem. Zmianę trenera widzi, zmiany admina nie.

## Decyzja

1. **Jedna droga na serwerze** dla obu (`clientSettings.service.ts`): sprawdza uprawnienie, zmienia tylko to, co przysłano, i zostawia ślad w tej samej transakcji. Idą nią podpowiedzi, ustawienia treningu, cel tygodniowy i ustawienia jednego ćwiczenia.
2. **Ślad jest inny.** Trener zostawia osobie wiadomość, `coach_settings_notices`. Admin zostawia tylko wpis `SETTINGS_CHANGED` w `admin_log`, z każdą wartością przed i po.
3. **Każdy wybór zapisuje się od razu**, na miejscu, bez przycisku „Zapisz” i bez okien, tak jak we własnych ustawieniach.
4. **Jedna karta, ile by nie było dotknięć.** Nieprzeczytaną wiadomość tego samego trenera zastępuje nowa, która łączy obie; ustawienie cofnięte z niej znika. Nowa ma własne id, więc akceptacja starszej nigdy nie ukryje późniejszej zmiany. Zmiany admina u jednej osoby w ciągu 10 minut to jeden wpis.
5. **Nic z urządzenia nie ginie.** Przy pierwszym przejęciu urządzenie wysyła ustawienia podpowiedzi, których konto nie ma (`missingHints`), więc jedna zmiana trenera nie kasuje własnych ustawień osoby.
6. Wygrywa ostatnia zmiana, która dotrze, jak między dwoma urządzeniami jednej osoby.

## Rozważane alternatywy

- Przycisk „Zapisz”, który zbiera zmiany: sam daje jedną wiadomość, ale to krok więcej i zgubiony szkic po wyjściu z zakładki.
- Nowy `kind` w `coach_plan_notices`: zainstalowane aplikacje czytają te wiersze jak plany.
- Pokazywanie też zmiany admina: właściciel zdecydował inaczej. Polityka prywatności mówi, że admin może to zrobić.

## Konsekwencje

- Trener widzi wartości domyślne, dopóki urządzenie osoby nie wyśle swoich ustawień; zakładka o tym mówi.
- Niezaktualizowana apka przejmuje podpowiedzi i cel, ale nie pokazuje karty.
- **Zabezpieczenie:** `clientSettings.itest.ts`, `personSettings.json` i `missing` w `hintSettings.json` w obu zestawach parity, `clientSettings.test.tsx` (PWA), `coachPanel.test.tsx` i `coach.test.tsx` (apka).
