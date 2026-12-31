# gym_machine_photos

Purpose: One row is the user's own full photo of one of their machines (#694, ADR 165); its small copy is `gym_machines.thumb`.

## Columns

- `machineId` — the machine and the primary key (`gym_machines.id`).
- `image` — JPEG in base64, made small on the device; at most 500 000 characters, checked by the API.
- `updatedAt` — when the photo was last replaced.

## Invariants

- At most one photo per machine; read by the owner of the machine and, at a shared gym, by an admin (ADR 167). At most 200 per user, checked by the API.
- Deleting the machine deletes the photo (`onDelete: Cascade`).
- Not synced: no trigger and no local table in the app.

---

<!-- PL -->

# gym_machine_photos

Cel: Jeden wiersz to własne pełne zdjęcie jednej z maszyn użytkownika (#694, ADR 165); jego mała kopia to `gym_machines.thumb`.

## Kolumny

- `machineId` — maszyna i klucz główny (`gym_machines.id`).
- `image` — JPEG w base64, zmniejszony na urządzeniu; najwyżej 500 000 znaków, pilnuje tego API.
- `updatedAt` — kiedy zdjęcie ostatnio zmieniono.

## Niezmienniki

- Najwyżej jedno zdjęcie na maszynę; czyta je właściciel maszyny, a na wspólnej siłowni też administrator (ADR 167). Najwyżej 200 na użytkownika, pilnuje tego API.
- Usunięcie maszyny usuwa zdjęcie (`onDelete: Cascade`).
- Bez synchronizacji: nie ma wyzwalacza ani tabeli lokalnej w apce.
