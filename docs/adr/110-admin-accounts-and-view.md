---
paths: [backend/src/modules/admin/**, backend/src/common/middleware/viewAs.ts, frontend/src/features/admin/**, frontend/src/utils/viewAs.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR 110 — The Admin Sees the App as a Person and Looks After Accounts

Completes the panel of ADR 107 and 108 (#419, stages 3 to 5). Supersedes the remark of ADR 107 that the panel never shows more than plans and completed workouts: the view also shows a workout in progress and gyms.

## Context

The owner asked to finish the panel: ready content in one place, the app as a person sees it, and changing or deleting an account. This touches real people's data, and dev and production share one database.

## Decision

1. **"Zobacz jak ta osoba" is read only, enforced by the server.** The PWA sends `X-View-As`; `viewAs.ts` accepts it only from an admin, only for `GET`, only on a short list of addresses and only within an hour of a `VIEWED` entry in `admin_log`. Phone, body weight and every note leave the answer as `null`.
2. The view is a separate page load (`/?podglad=<id>`) with its own memory storage and its own IndexedDB, erased at both ends. The admin's data on the device is not read or changed.
3. **Account changes** (name, e-mail, deletion) ask for the admin's own password. A new e-mail and a new password go through the links that already exist; the admin never sets either.
4. **Deletion has two steps.** The first blocks the account (`users.deletionRequestedAt`), ends its sessions and mails the person; it can be undone. The second is possible after 14 days, by hand, with the password and the e-mail typed. Nothing deletes by itself.
5. Another admin's account and the built-in owner cannot be changed from the panel.
6. **"Gotowe" reuses what exists.** Plans and exercises open on their own screens, where an admin could already edit them; only shared gyms get a new form. A shared gym that others use cannot be deleted, because its machines and photos would go with it.

## Alternatives considered

- Signing in as the person with a real token: it could write, and the log would show the person as the author.
- Handing the admin a file with the person's data before deletion: it would hold the notes and weight hidden elsewhere. The mail tells the person how to ask for a copy.
- Deleting automatically after 14 days: a mistake would become final with nobody looking.
- Hiding ready plans and exercises: not built; those in use cannot be deleted anyway.

## Consequences

- A blocked person gets `403` at sign-in with the reason, `401` in open sessions.
- Someone who takes over an admin's session can look at accounts, but needs the password to change or delete one. Restoring, signing out everywhere and sending a password link do not ask: none of them loses data.
- The privacy policy (1.7) describes the view, the changes and the deletion.
- **Guardrail:** `admin.itest.ts` (access, hidden fields, the wait, the password), `gym.itest.ts`, `viewAs.test.ts`, `adminPanel.test.tsx`.

<!-- PL -->

# ADR 110 — Admin widzi aplikację jak dana osoba i opiekuje się kontami

Kończy panel z ADR 107 i 108 (#419, etapy 3–5). Zastępuje uwagę z ADR 107, że panel nie pokazuje nic poza planami i zakończonymi treningami: podgląd pokazuje też trening w toku i siłownie.

## Kontekst

Właściciel poprosił o dokończenie panelu: gotowe treści w jednym miejscu, aplikacja oczami danej osoby oraz zmiana i usuwanie konta. To dotyka danych prawdziwych osób, a dev i produkcja mają jedną bazę.

## Decyzja

1. **„Zobacz jak ta osoba” tylko pokazuje i pilnuje tego serwer.** PWA wysyła `X-View-As`; `viewAs.ts` przyjmuje go tylko od admina, tylko dla `GET`, tylko pod kilkoma adresami i tylko przez godzinę od wpisu `VIEWED` w `admin_log`. Telefon, masa ciała i wszystkie notatki wychodzą w odpowiedzi jako `null`.
2. Podgląd to osobne wczytanie strony (`/?podglad=<id>`) z własną pamięcią i własnym IndexedDB, czyszczonym na początku i na końcu. Danych admina na urządzeniu nie czyta ani nie zmienia.
3. **Zmiany konta** (imię, e-mail, usunięcie) pytają o własne hasło admina. Nowy e-mail i nowe hasło idą przez istniejące linki; admin nigdy nie ustawia ich sam.
4. **Usuwanie ma dwa kroki.** Pierwszy blokuje konto (`users.deletionRequestedAt`), kończy sesje i wysyła osobie e-mail; można go cofnąć. Drugi jest możliwy po 14 dniach, ręcznie, z hasłem i wpisanym e-mailem. Nic nie usuwa się samo.
5. Konta innego admina i właściciela wbudowanego katalogu nie da się zmienić z panelu.
6. **„Gotowe” używa tego, co już jest.** Plany i ćwiczenia otwierają się na swoich ekranach, gdzie admin już mógł je edytować; nowy formularz mają tylko wspólne siłownie. Wspólnej siłowni, z której korzystają inni, nie da się usunąć, bo zniknęłyby jej maszyny i zdjęcia.

## Rozważane alternatywy

- Logowanie jako ta osoba prawdziwym tokenem: dałoby się zapisywać, a dziennik wskazałby ją jako autora.
- Plik z danymi osoby dla admina przed usunięciem: zawierałby notatki i wagę, ukryte gdzie indziej. E-mail mówi osobie, jak poprosić o kopię.
- Automatyczne usuwanie po 14 dniach: pomyłka stałaby się ostateczna bez niczyjego spojrzenia.
- Ukrywanie gotowych planów i ćwiczeń: nie zbudowane; używanych i tak nie da się usunąć.

## Konsekwencje

- Zablokowana osoba dostaje przy logowaniu `403` z powodem, a w otwartych sesjach `401`.
- Kto przejmie sesję admina, może oglądać konta, ale do zmiany lub usunięcia potrzebuje hasła. Przywrócenie, wylogowanie wszędzie i link do hasła nie pytają: żadne z nich nie traci danych.
- Polityka prywatności (1.7) opisuje podgląd, zmiany i usuwanie.
- **Zabezpieczenie:** `admin.itest.ts` (dostęp, ukryte pola, czekanie, hasło), `gym.itest.ts`, `viewAs.test.ts`, `adminPanel.test.tsx`.
