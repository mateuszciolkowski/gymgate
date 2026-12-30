---
paths: [shared/parity/hintSettings.json, frontend/src/utils/hintSettings.ts, mobile/src/domain/hintSettings.ts, frontend/src/utils/progressionStore.ts, mobile/src/features/settings/progressionStore.ts, mobile/src/features/settings/syncHints.ts, backend/src/modules/user/hintSettings.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 149 — Hint Settings Live on the Account

Supersedes the device storage in: [ADR 011](011-progression-suggestions.md). Adds to: [ADR 114](114-suggestions-only-when-clear.md).

## Context

The settings of the weight hints (on or off, pace, kinds, rep ranges, sets, muted exercises) were kept on the device, so a person with the PWA and the app set them twice (#592).

## Decision

1. **`users.hintSettings`** (JSON) holds only what the person changed; a missing setting has its default. `PATCH /api/auth/me` and the sync operation `profile.setHintSettings` take a change, never the whole state, and the server merges it, exercise by exercise.
2. The screens keep reading the device's copy, so nothing waits for the network. A change is used at once and waits on the device until the account has it.
3. The first time, an account without settings takes the device's; an account with settings wins over the device.
4. The device remembers whose settings it holds. Another account on it starts from its own settings or the defaults.
5. The app's local migration clears the sync cursor, so an updated app learns the account's settings before it sends its own.

The rest timer, the weight step, the unit and the look stay on the device.

## Alternatives considered

- Sending the whole state: two devices changed offline would undo each other.
- One column per setting: ranges, sets and muted exercises are maps anyway.

## Consequences

- An app build from before this change keeps its own settings on the device and ignores the new field.
- When two devices change the same setting, the change that reaches the server last stays.
- **Guardrail:** `hintSettings.json` in both parity suites, `hintSettings.itest.ts`, `syncHints.test.ts`, `AuthContext.test.tsx`.

<!-- PL -->

# ADR 149 — Ustawienia podpowiedzi są na koncie

Zastępuje zapis na urządzeniu z: [ADR 011](011-progression-suggestions.md). Uzupełnia: [ADR 114](114-suggestions-only-when-clear.md).

## Kontekst

Ustawienia podpowiedzi ciężaru (włączone czy nie, tempo, rodzaje, zakresy powtórzeń, serie, wyciszone ćwiczenia) były na urządzeniu, więc kto ma PWA i apkę, ustawiał je dwa razy (#592).

## Decyzja

1. **`users.hintSettings`** (JSON) trzyma tylko to, co osoba zmieniła; brakujące ustawienie ma wartość domyślną. `PATCH /api/auth/me` i operacja sync `profile.setHintSettings` przyjmują zmianę, nigdy cały stan, a serwer ją scala, ćwiczenie po ćwiczeniu.
2. Ekrany dalej czytają kopię z urządzenia, więc nic nie czeka na sieć. Zmiana działa od razu i czeka na urządzeniu, aż konto ją dostanie.
3. Za pierwszym razem konto bez ustawień bierze te z urządzenia; konto z ustawieniami wygrywa z urządzeniem.
4. Urządzenie pamięta, czyje ustawienia trzyma. Inne konto zaczyna od swoich ustawień albo od domyślnych.
5. Lokalna migracja apki czyści kursor synchronizacji, więc zaktualizowana apka pozna ustawienia konta, zanim wyśle swoje.

Odliczanie przerwy, krok ciężaru, jednostka i wygląd zostają na urządzeniu.

## Rozważane alternatywy

- Wysyłanie całego stanu: dwa urządzenia zmienione bez internetu cofałyby sobie zmiany.
- Osobna kolumna na każde ustawienie: zakresy, serie i wyciszone ćwiczenia i tak są mapami.

## Konsekwencje

- Apka sprzed tej zmiany zostaje przy swoich ustawieniach na urządzeniu i pomija nowe pole.
- Gdy dwa urządzenia zmienią to samo ustawienie, zostaje zmiana, która dotarła na serwer jako ostatnia.
- **Zabezpieczenie:** `hintSettings.json` w obu zestawach parity, `hintSettings.itest.ts`, `syncHints.test.ts`, `AuthContext.test.tsx`.
