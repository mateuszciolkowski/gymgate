---
paths: [backend/prisma/schema.prisma, backend/src/modules/gym/gym.service.ts, backend/src/modules/gym/gym.schema.ts, backend/src/modules/workout/workout.service.ts, backend/src/modules/sync/sync.service.ts, backend/src/modules/sync/sync.pull.service.ts, backend/scripts/gyms-osm.ts, backend/scripts/gyms-import.ts, backend/prisma/data/gyms-pl.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-13
---

# ADR-018 – Gyms Live in the Database, Come from OpenStreetMap and Keep `gymName` in Step

## Context

A workout had only a free-text `gymName` (#249). The owner wants a workout linked to a concrete gym, found by name or address, because machines will later be told apart by gym (#126, #224). Decided by the owner on 2026-12-13: the list covers Poland and is downloaded once; a gym added by hand is visible only to its author, an admin can add gyms for everyone; the list lives in our database. Installed app builds know only `gymName`.

## Decision

- Table `gyms`; `creatorUserId` NULL = visible to everyone, as for exercises. `Workout.gymId` and `User.defaultGymId` are nullable.
- The list is built by `scripts/gyms-osm.ts` from OpenStreetMap (ODbL, clients show "© OpenStreetMap"), reviewed as a file in the repository and loaded by `scripts/gyms-import.ts`, keyed by `osmId`. Missing addresses are filled from coordinates and can name the neighbouring building. The import never deletes.
- `resolveGymLink` decides the pair for REST and sync: a visible gym sets `gymId` and its name in `gymName`; a really changed `gymName` without `gymId` drops the link; a gym the user cannot see is not linked, but the workout is still saved.
- The client may choose the id of a new gym, so a retried offline create gives one gym.

## Alternative considered

- A file shipped with both clients: less server work, but admin additions and corrections need a release, and own gyms need the database anyway.
- Asking a map service on every search: always fresh, but needs a signal, a paid key or a forbidden use of the public geocoder, and gives no stable ids.
- Refusing a workout with an unknown gym: stricter, but a gym deleted while the phone was offline would cost the user a training.

## Consequences

- The import adds about 1600 rows to `sync_changes`, so an app pulls them in a few pages. Builds without gyms ignore them; after its update the app must take one full snapshot.
- The list ages; refreshing it means running both scripts again and reviewing the diff.
- **Guardrail:** `gym.itest.ts` (visibility, the pair rules, import run twice), `gyms-osm.test.ts` (filter) and `mobile/src/sync/pull.test.ts` (a build ignores unknown rows and fields).

---

<!-- PL -->

# ADR-018 – Siłownie są w bazie, pochodzą z OpenStreetMap i pilnują zgodności z `gymName`

## Kontekst

Trening miał tylko wpisywane ręcznie `gymName` (#249). Właściciel chce powiązać trening z konkretną siłownią, znajdowaną po nazwie albo adresie, bo później maszyny będą rozróżniane według siłowni (#126, #224). Właściciel zdecydował 2026-12-13: lista obejmuje Polskę i jest pobrana raz; siłownię dodaną ręcznie widzi tylko autor, admin może dodawać siłownie dla wszystkich; lista jest w naszej bazie. Zainstalowane wersje apki znają tylko `gymName`.

## Decyzja

- Tabela `gyms`; `creatorUserId` NULL = widoczna dla wszystkich, jak w ćwiczeniach. `Workout.gymId` i `User.defaultGymId` mogą być puste.
- Listę buduje `scripts/gyms-osm.ts` z OpenStreetMap (ODbL, klienci pokazują „© OpenStreetMap”), jest przeglądana jako plik w repozytorium i wczytywana przez `scripts/gyms-import.ts` według `osmId`. Brakujące adresy są uzupełniane ze współrzędnych i mogą wskazywać sąsiedni budynek. Import nigdy nie usuwa.
- `resolveGymLink` ustala parę dla REST i synchronizacji: widoczna siłownia ustawia `gymId` i swoją nazwę w `gymName`; naprawdę zmienione `gymName` bez `gymId` usuwa powiązanie; siłownia, której użytkownik nie widzi, nie jest podpinana, ale trening i tak się zapisuje.
- Klient może wybrać id nowej siłowni, więc ponowione tworzenie offline daje jedną siłownię.

## Rozważana alternatywa

- Plik dostarczany z oboma klientami: mniej pracy na serwerze, ale dodatki admina i poprawki wymagają wydania, a własne siłownie i tak potrzebują bazy.
- Pytanie serwisu map przy każdym wyszukiwaniu: zawsze świeże, ale wymaga zasięgu, płatnego klucza albo niedozwolonego użycia publicznego geokodera i nie daje stałych id.
- Odrzucanie treningu z nieznaną siłownią: surowsze, ale siłownia usunięta, gdy telefon był offline, kosztowałaby użytkownika trening.

## Konsekwencje

- Import dodaje około 1600 wierszy do `sync_changes`, więc apka pobiera je w kilku stronach. Wersje bez siłowni je pomijają; po aktualizacji apka musi raz pobrać pełną kopię.
- Lista się starzeje; odświeżenie to ponowne uruchomienie obu skryptów i przejrzenie różnic.
- **Zabezpieczenie:** `gym.itest.ts` (widoczność, zasady pary, podwójny import), `gyms-osm.test.ts` (filtr) i `mobile/src/sync/pull.test.ts` (wersja pomija nieznane wiersze i pola).
