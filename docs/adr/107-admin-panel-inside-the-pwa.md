---
paths: [backend/src/modules/admin/**, frontend/src/features/admin/**]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR 107 — The Admin Panel Lives in the PWA and Starts With Looking Only

## Context

The owner wants to manage people and plans from a phone and a computer (#419). Until now that meant logging in to someone's account or touching the database, which dev and production share.

## Decision

1. The panel is a screen of the PWA, opened from "Panel admina" in Ustawienia. The row shows only to an admin and the code loads only when the panel opens. The native app has no panel.
2. The server guards it: `/api/admin/*` sits behind one check, and the role is read from the database on every request.
3. Stage 1 only looks: people, their plans and their completed workouts. Nothing in it changes data. Changing plans and accounts comes in later stages of the plan in `docs/superpowers/specs/2026-12-26-panel-admina-design.md`.
4. Phone, body weight, notes, gyms and password are never sent. The e-mail is, because it tells apart people with one name.
5. Opening a person writes an entry in `admin_log` before anything is shown. Entries have no foreign keys, so they outlive the account, and are dropped after a year.
6. The coach's progress screen is reused with its own source of workouts.
7. On a computer the panel is one column, like Podopieczni; the list beside the details comes with editing.

## Alternatives considered

- A separate web app: its own login, look and deploy for one person.
- A ready-made database admin: writes past the rules of the app and the sync log.

## Consequences

- The privacy policy (1.5) says the administrator may look into an account and that it is recorded.
- Someone who takes over an admin account can read everyone's plans and workouts; the later stages ask for the password again before a change.
- **Guardrail:** `admin.itest.ts` checks access, private fields and the log; `adminPanel.test.tsx` checks that the panel only reads.

<!-- PL -->

# ADR 107 — Panel admina jest w PWA i na początek tylko pokazuje

## Kontekst

Właściciel chce zarządzać osobami i planami z telefonu i komputera (#419). Dotąd trzeba było logować się na cudze konto albo ruszać bazę, wspólną dla dev i produkcji.

## Decyzja

1. Panel to ekran PWA, otwierany wierszem „Panel admina” w Ustawieniach. Wiersz widzi tylko admin, a kod ładuje się dopiero po otwarciu panelu. Apka na telefon panelu nie ma.
2. Pilnuje go serwer: `/api/admin/*` stoi za jednym sprawdzeniem, a rola jest czytana z bazy przy każdym żądaniu.
3. Etap 1 tylko pokazuje: osoby, ich plany i zakończone treningi. Niczego nie zmienia. Zmiana planów i kont to dalsze etapy z planu `docs/superpowers/specs/2026-12-26-panel-admina-design.md`.
4. Telefon, masa ciała, notatki, siłownie i hasło nigdy nie są wysyłane. E-mail jest, bo odróżnia osoby o tym samym nazwisku.
5. Otwarcie osoby zapisuje wpis w `admin_log`, zanim cokolwiek się pokaże. Wpisy nie mają kluczy obcych, więc zostają po usunięciu konta, i znikają po roku.
6. Ekran postępów trenera jest użyty ponownie, z własnym źródłem treningów.
7. Na komputerze panel ma jedną kolumnę, jak Podopieczni; lista obok szczegółów dojdzie razem z edycją.

## Rozważane alternatywy

- Osobna aplikacja: własne logowanie, wygląd i wdrożenie dla jednej osoby.
- Gotowy panel do bazy: pisze z pominięciem reguł aplikacji i dziennika synchronizacji.

## Skutki

- Polityka prywatności (1.5) mówi, że administrator może zajrzeć na konto i że jest to zapisywane.
- Kto przejmie konto admina, przeczyta plany i treningi wszystkich; dalsze etapy przed zmianą pytają jeszcze raz o hasło.
- **Zabezpieczenie:** `admin.itest.ts` sprawdza dostęp, prywatne pola i dziennik; `adminPanel.test.tsx` sprawdza, że panel tylko czyta.
