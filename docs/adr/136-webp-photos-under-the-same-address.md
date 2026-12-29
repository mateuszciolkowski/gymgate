---
paths: [backend/src/common/middleware/webpPhotos.ts, backend/uploads/exercise-photos/**]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-29
---

# ADR 136 — Exercise Photos Go Out as WebP Under Their JPEG Address

## Context

The photos are about 190 kB each, 49 MB together, and a first visit to a full account downloads about 11 MB (#584).

## Decision

1. Every `<name>.jpeg` in `backend/uploads/exercise-photos` has a `<name>.webp` next to it (same size, quality 80), 9 MB together.
2. The server answers the JPEG address with the WebP copy when the client accepts it, with `Vary: Accept`. Otherwise it sends the JPEG.
3. The addresses in the database do not change, so nothing is migrated and installed apps get the smaller photos too.
4. Photos added in the admin panel are kept in the database and stay JPEG.

## Alternatives considered

- New file names in the database, as the issue proposed: a change of production data and of every client's list for the same result.
- Converting on the server: a native image library for files that change rarely.

## Consequences

- A photo already kept on a device stays as it is.
- A new built-in photo needs its WebP copy: `cwebp -q 80 -m 6 <name>.jpeg -o <name>.webp`.
- **Guardrail:** `app.integration.test.ts`: every photo has a copy of at most 100 kB, and the address answers both formats.

---

<!-- PL -->

# ADR 136 — Zdjęcia ćwiczeń wychodzą jako WebP pod adresem JPEG

## Kontekst

Zdjęcia mają po ok. 190 kB, razem 49 MB, a pierwsze wejście na pełne konto pobiera ok. 11 MB (#584).

## Decyzja

1. Każdy `<name>.jpeg` w `backend/uploads/exercise-photos` ma obok `<name>.webp` (ten sam rozmiar w pikselach, jakość 80), razem 9 MB.
2. Serwer pod adresem JPEG odsyła kopię WebP, gdy klient ją przyjmuje, z `Vary: Accept`. W przeciwnym razie wysyła JPEG.
3. Adresy w bazie się nie zmieniają, więc nie ma migracji, a zainstalowane wersje apki też dostają mniejsze zdjęcia.
4. Zdjęcia dodane w panelu administratora leżą w bazie i zostają w JPEG.

## Rozważone alternatywy

- Nowe nazwy plików w bazie, jak proponowało zgłoszenie: zmiana danych produkcyjnych i list w każdym kliencie dla tego samego efektu.
- Zamiana na serwerze: natywna biblioteka graficzna dla plików, które rzadko się zmieniają.

## Konsekwencje

- Zdjęcie zapisane już na urządzeniu zostaje, jakie było.
- Nowe zdjęcie wbudowane potrzebuje kopii WebP: `cwebp -q 80 -m 6 <name>.jpeg -o <name>.webp`.
- **Zabezpieczenie:** `app.integration.test.ts`: każde zdjęcie ma kopię do 100 kB, a adres odpowiada w obu formatach.
