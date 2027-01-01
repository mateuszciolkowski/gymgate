---
paths: [shared/parity/trainingSettings.json, frontend/src/utils/trainingSettings.ts, mobile/src/domain/trainingSettings.ts, frontend/src/utils/progressionStore.ts, mobile/src/features/settings/progressionStore.ts, mobile/src/features/settings/syncHints.ts, backend/src/modules/user/trainingSettings.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-01
---

# ADR 173 — Training Settings Live on the Account, Key by Key

Supersedes in [ADR 149](149-hint-settings-on-the-account.md) the sentence that the rest timer, the weight step and the unit stay on the device, and the words "on the device" about the same settings in ADR 053, 086, 154 and 157.

## Context

Reserve, warm-up sets, plates, rest, weight tracking, the weight step and the unit of statistics were kept on the device. The owner wants a coach and an admin to set them for another person, which needs them on the account.

## Decision

1. **`users.trainingSettings`** (JSON) holds only what was set. `PATCH /api/auth/me` and the sync operation `profile.setTrainingSettings` take a change and the server merges it, as in ADR 149.
2. The screens keep reading the device's copy, one key each, so nothing waits for the network.
3. **Adoption is decided key by key**: a change waiting here wins, then the account's value, and a key the account does not have is sent from the device. Somebody else can set one key before the person's device has sent the others, and nothing is lost.
4. Settings of another account on the device are dropped, never sent.
5. The PWA sends nothing to a server that does not know the field; the change keeps waiting.
6. Sound, vibration, the body drawing, the theme and the unit of each machine stay on the device.

## Alternatives considered

- Keys inside `hintSettings`: no migration, but rest and plates are not hints.
- "The account wins as a whole", as in ADR 149: one key set by a coach would hide everything the person had set.

## Consequences

- With two devices set differently, the first one to sync wins for the keys it has.
- An app that was not updated keeps its own settings and ignores the field.
- **Guardrail:** `trainingSettings.json` in both parity suites, `trainingSettings.itest.ts`, `syncHints.test.ts`, `AuthContext.test.tsx`.

<!-- PL -->

# ADR 173 — Ustawienia treningu są na koncie, klucz po kluczu

Zastępuje w [ADR 149](149-hint-settings-on-the-account.md) zdanie, że przerwa, krok ciężaru i jednostka zostają na urządzeniu, oraz słowa „na urządzeniu” o tych samych ustawieniach w ADR 053, 086, 154 i 157.

## Kontekst

Zapas, serie rozgrzewkowe, talerze, przerwa, zapisywanie wagi, krok ciężaru i jednostka statystyk były na urządzeniu. Właściciel chce, żeby trener i admin mogli je ustawić innej osobie, więc muszą być na koncie.

## Decyzja

1. **`users.trainingSettings`** (JSON) trzyma tylko to, co ustawiono. `PATCH /api/auth/me` i operacja sync `profile.setTrainingSettings` przyjmują zmianę, a serwer ją scala, jak w ADR 149.
2. Ekrany dalej czytają kopię z urządzenia, po jednym kluczu, więc nic nie czeka na sieć.
3. **O przejęciu decyduje każdy klucz osobno**: wygrywa zmiana czekająca na urządzeniu, potem wartość z konta, a klucz, którego konto nie ma, idzie z urządzenia. Ktoś inny może ustawić jeden klucz, zanim urządzenie tej osoby wyśle resztę, i nic nie ginie.
4. Ustawienia innego konta na tym urządzeniu są usuwane, nigdy wysyłane.
5. PWA nic nie wysyła serwerowi, który nie zna pola; zmiana dalej czeka.
6. Dźwięk, wibracja, sylwetka, motyw i jednostka każdej maszyny zostają na urządzeniu.

## Rozważane alternatywy

- Klucze w `hintSettings`: bez migracji, ale przerwa i talerze to nie podpowiedzi.
- „Konto wygrywa w całości”, jak w ADR 149: jeden klucz ustawiony przez trenera zasłoniłby wszystko, co osoba ustawiła.

## Konsekwencje

- Przy dwóch różnie ustawionych urządzeniach wygrywa to, które pierwsze się zsynchronizuje, dla kluczy, które ma.
- Niezaktualizowana apka zostaje przy swoich ustawieniach i pomija pole.
- **Zabezpieczenie:** `trainingSettings.json` w obu zestawach parity, `trainingSettings.itest.ts`, `syncHints.test.ts`, `AuthContext.test.tsx`.
