---
paths: [frontend/src/features/menu/components/MenuScreen.tsx, frontend/src/features/menu/components/TrainingSettingsScreen.tsx, frontend/src/features/menu/components/SettingsRow.tsx, frontend/src/features/workouts/components/SummaryStatsCard.tsx, frontend/src/utils/summaryStats.ts, frontend/src/utils/progressionStore.ts, mobile/src/features/settings/SettingsScreen.tsx, mobile/src/features/settings/TrainingSettingsScreen.tsx, mobile/src/features/settings/SettingsRow.tsx, mobile/src/features/workouts/SummaryStatsCard.tsx, mobile/src/domain/summaryStats.ts, mobile/src/features/settings/progressionStore.ts, shared/parity/summaryStats.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-20
---

# ADR-053 – Settings in Sections, Weight Tracking as One Opt-In Switch

## Context

Settings grew one row at a time: training preferences, automations and app or account items sat in one list, and the Trening screen mixed suggestions, the rest timer, goals and screen options without order. Body weight had a switch that only changed what a tap on the "Waga" tile does (ADR 045, point 4) while the tile itself stayed. The owner asked (20.12.2026) to split the user's own settings from the account ones, to group the training ones with the automations and suggestions apart, to keep short, accurate descriptions, to have most things off by default, and for body weight: when tracking is on, the weight is always the third tile on Treningi and cannot be removed from the card.

## Decision

1. **Main settings screen** (both clients), in sections: "Twoje ustawienia" (Trening, Motyw kolorystyczny), "Konto" (PWA: the Konto screen; app: profile, password, e-mail, "Pobierz moje dane"), "Dane i aplikacja" (CSV export, update check or version, local refresh; formerly "Synchronizacja"), in the app also "Dokumenty"; then logout (and account deletion in the app). The separate "Waga" row is gone.
2. **Trening screen** in sections: "Podpowiedzi i automatyka" (Sugestie progresu with its settings and "Sugestie korzystają z wagi", Timer przerwy with its length and, in the PWA, the end sound), "Cele" (weekly goal, default gym), "Ekran treningu" (weight step, muscle map body), "Waga ciała" ("Śledzenie wagi" and, while on, "Dziennik wagi" opening the weight screen). Each row has a one-line description of what it does now.
3. **"Śledzenie wagi"** replaces "Przycisk wagi na ekranie Treningi" and keeps its device key `gymgate-weight-button` ("1" on, "0" off). Never set, it is on only when the account already has a logged weight, so a user who logs weight keeps it and a new user starts with it off (`parseWeightTracking`).
   - On: the summary card shows "Waga" as the fixed third tile (tap adds today's weight); the picker offers the other stats and the user picks two. "Sugestie korzystają z wagi" is shown and applies.
   - Off: no "Waga" tile (the gap is filled in list order), the picker offers three stats without "Waga", no "Dziennik wagi" row, and suggestions ignore the body weight. Logged entries are kept on the account.
   - `cardStats(chosen, tracking)` and `pickedStatsCount(tracking)` in `summaryStats.ts` of both clients decide the tiles; fixture `shared/parity/summaryStats.json` (`tracking`, `card`).
4. **Defaults:** suggestions off (ADR 012), rest timer off (#339), weight tracking off unless the account has a logged weight; sub-options keep their defaults (90 s, end sound on, weight step 2.5 kg, 3 sets, heaviest sets counted, extra set on, weight in suggestions on) and only show when their parent is on.
5. This supersedes ADR 045 point 4 and the "shown by default" of the weight entry in ADR 038; nothing else of them changes. No backend, schema or sync change.

## Alternative considered

- Separate screens for suggestions and the rest timer: more taps for a handful of rows; sections on one screen keep everything one tap from Ustawienia.
- A new storage key for weight tracking: a device that had hidden the old button would lose that choice; the old values mean the same here.
- Weight tracking on the account: device-level like the other display settings (ADR 011); the log itself is already on the account.

## Consequences

- A new device of a user with logged weight shows the tile without asking; a user who never logged weight sees no weight on Treningi until they switch tracking on.
- The weight screen opens from Ustawienia → Trening → Waga ciała, from the tile and from an exercise's stats.
- **Guardrail:** `shared/parity/summaryStats.json` (`tracking`, `card`) in both parity suites; `SummaryStatsCard.test.tsx`, `TrainingsScreen.test.tsx`, `WorkoutItemCard.test.tsx` and the settings tests (`TrainingSettingsScreen.test.tsx`, `MenuScreen.test.tsx`; app `settings.test.tsx`) in both clients.

<!-- PL -->

# ADR-053 – Ustawienia w sekcjach, śledzenie wagi jako jeden przełącznik do włączenia

## Kontekst

Ustawienia rosły po jednym wierszu: preferencje treningowe, automaty i pozycje aplikacji lub konta były na jednej liście, a ekran Trening mieszał sugestie, timer przerwy, cele i opcje ekranu bez porządku. Waga ciała miała przełącznik, który zmieniał tylko to, co robi dotknięcie kafelka „Waga” (ADR 045, punkt 4), a sam kafelek zostawał. Właściciel poprosił (20.12.2026), żeby oddzielić ustawienia użytkownika od ustawień konta, zebrać treningowe z automatami i sugestiami osobno, mieć krótkie, trafne opisy, większość rzeczy domyślnie wyłączoną, a przy wadze: gdy śledzenie jest włączone, waga jest zawsze trzecim kafelkiem na Treningach i nie da się jej zdjąć z karty.

## Decyzja

1. **Główny ekran ustawień** (oba klienty), w sekcjach: „Twoje ustawienia” (Trening, Motyw kolorystyczny), „Konto” (PWA: ekran Konto; apka: profil, hasło, e-mail, „Pobierz moje dane”), „Dane i aplikacja” (eksport CSV, sprawdzenie aktualizacji albo wersja, odświeżenie danych lokalnych; wcześniej „Synchronizacja”), w apce też „Dokumenty”; potem wylogowanie (i usunięcie konta w apce). Osobny wiersz „Waga” znika.
2. **Ekran Trening** w sekcjach: „Podpowiedzi i automatyka” (Sugestie progresu z ustawieniami i „Sugestie korzystają z wagi”, Timer przerwy z czasem i, w PWA, dźwiękiem na koniec), „Cele” (cel tygodniowy, siłownia domyślna), „Ekran treningu” (krok ciężaru, sylwetka mapy mięśni), „Waga ciała” („Śledzenie wagi” i, gdy włączone, „Dziennik wagi” otwierający ekran wagi). Każdy wiersz ma jednozdaniowy opis tego, co teraz robi.
3. **„Śledzenie wagi”** zastępuje „Przycisk wagi na ekranie Treningi” i zachowuje jego klucz na urządzeniu `gymgate-weight-button` („1” włączone, „0” wyłączone). Gdy nigdy nie ustawione, jest włączone tylko wtedy, gdy konto ma już wpisaną wagę, więc ktoś, kto wpisuje wagę, ją zachowuje, a nowy użytkownik zaczyna z wyłączonym (`parseWeightTracking`).
   - Włączone: karta podsumowania pokazuje „Waga” jako stały trzeci kafelek (dotknięcie dodaje dzisiejszą wagę); wybór oferuje pozostałe statystyki i użytkownik wybiera dwie. „Sugestie korzystają z wagi” są widoczne i działają.
   - Wyłączone: bez kafelka „Waga” (lukę wypełnia kolejność listy), wybór oferuje trzy statystyki bez „Wagi”, nie ma wiersza „Dziennik wagi”, a sugestie pomijają wagę ciała. Wpisy zostają na koncie.
   - O kafelkach decydują `cardStats(chosen, tracking)` i `pickedStatsCount(tracking)` w `summaryStats.ts` obu klientów; fixture `shared/parity/summaryStats.json` (`tracking`, `card`).
4. **Domyślne:** sugestie wyłączone (ADR 012), timer przerwy wyłączony (#339), śledzenie wagi wyłączone, chyba że konto ma wpisaną wagę; opcje podrzędne zachowują swoje domyślne (90 s, dźwięk na koniec włączony, krok 2,5 kg, 3 serie, liczone najcięższe serie, dodatkowa seria włączona, waga w sugestiach włączona) i pokazują się tylko przy włączonej opcji nadrzędnej.
5. Zastępuje punkt 4 ADR 045 i „domyślnie widoczny” wpis wagi z ADR 038; reszta tych ADR bez zmian. Bez zmian w backendzie, schemacie i synchronizacji.

## Rozważona alternatywa

- Osobne ekrany dla sugestii i timera przerwy: więcej dotknięć dla kilku wierszy; sekcje na jednym ekranie trzymają wszystko jedno dotknięcie od Ustawień.
- Nowy klucz dla śledzenia wagi: urządzenie, które ukryło stary przycisk, straciłoby ten wybór; stare wartości znaczą tu to samo.
- Śledzenie wagi na koncie: na urządzeniu jak inne ustawienia wyświetlania (ADR 011); sam dziennik już jest na koncie.

## Konsekwencje

- Nowe urządzenie użytkownika z wpisaną wagą pokazuje kafelek bez pytania; ktoś, kto nigdy nie wpisał wagi, nie widzi jej na Treningach, dopóki nie włączy śledzenia.
- Ekran wagi otwiera się z Ustawienia → Trening → Waga ciała, z kafelka i ze statystyk ćwiczenia.
- **Zabezpieczenie:** `shared/parity/summaryStats.json` (`tracking`, `card`) w obu zestawach parity; `SummaryStatsCard.test.tsx`, `TrainingsScreen.test.tsx`, `WorkoutItemCard.test.tsx` i testy ustawień (`TrainingSettingsScreen.test.tsx`, `MenuScreen.test.tsx`; apka `settings.test.tsx`) w obu klientach.
