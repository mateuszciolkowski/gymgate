---
paths: [frontend/src/features/gyms/GymMap.tsx, mobile/src/features/gyms/GymMap.tsx, frontend/src/features/gyms/GymPicker.tsx, mobile/src/features/gyms/GymPicker.tsx, shared/parity/gymNear.json, mobile/app.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-13
---

# ADR-019 – The Gym Map Uses MapLibre with OpenFreeMap Tiles, and the Position Stays on the Device

## Context

A gym can be picked from a map and found with "W pobliżu" (#250). The owner decided on 2026-12-13 that the position is used only on the device: not sent to our server and not stored. The library and the tile provider for both clients were left open.

## Decision

- Both clients draw the map with MapLibre (`maplibre-gl`, `@maplibre/maplibre-react-native`) and OpenFreeMap styles. No key, cost, cookies or view limit; commercial use is allowed; attribution is shown by MapLibre.
- Markers come from the gyms already on the device. Distances are counted there too (`nearestGyms`, `shared/parity/gymNear.json`).
- The position lives in the picker's state and disappears with it. The app asks only for access while in use.
- The map opens on request. The PWA loads the library then and keeps it out of the offline install.

## Alternative considered

- The tiles of openstreetmap.org: their usage policy does not allow relying on them in an app like this.
- Google or Apple maps: familiar, but a key with billing on Android and the web, and different code in each client.
- A list of nearest gyms without a map: no new library, but the owner asked for a map.

## Consequences

- The tile provider sees the IP address and which area is viewed, so after "W pobliżu" also the approximate surroundings. The privacy policy says so.
- OpenFreeMap gives no guarantee of availability. When it fails, the picker shows a message and the search keeps working; another provider needs only another style address.
- The app needs a new native build: both modules contain native code.
- **Guardrail:** `GymPicker.test.tsx` and `gyms.test.tsx` (marker, nearest first, no consent, no internet) and the `gymNear` fixture.

---

<!-- PL -->

# ADR-019 – Mapa siłowni używa MapLibre z kafelkami OpenFreeMap, a położenie zostaje na urządzeniu

## Kontekst

Siłownię można wybrać z mapy i znaleźć przyciskiem „W pobliżu” (#250). Właściciel zdecydował 2026-12-13, że położenie jest używane tylko na urządzeniu: bez wysyłania na nasz serwer i bez zapisywania. Biblioteka i dostawca kafelków dla obu klientów zostały do ustalenia.

## Decyzja

- Oba klienty rysują mapę przez MapLibre (`maplibre-gl`, `@maplibre/maplibre-react-native`) ze stylami OpenFreeMap. Bez klucza, kosztów, ciasteczek i limitu wyświetleń; użycie komercyjne jest dozwolone; źródło podpisuje MapLibre.
- Znaczniki pochodzą z siłowni, które już są na urządzeniu. Tam też liczone są odległości (`nearestGyms`, `shared/parity/gymNear.json`).
- Położenie żyje w stanie okna wyboru i znika razem z nim. Apka prosi tylko o dostęp podczas używania.
- Mapa otwiera się na żądanie. PWA dopiero wtedy ładuje bibliotekę i nie dołącza jej do instalacji offline.

## Rozważana alternatywa

- Kafelki openstreetmap.org: ich zasady nie pozwalają opierać na nich takiej aplikacji.
- Mapy Google albo Apple: znajome, ale wymagają klucza z rozliczeniami na Androidzie i w przeglądarce oraz innego kodu w każdym kliencie.
- Lista najbliższych siłowni bez mapy: bez nowej biblioteki, ale właściciel chciał mapę.

## Konsekwencje

- Dostawca kafelków widzi adres IP i oglądany obszar, więc po „W pobliżu” także przybliżoną okolicę. Mówi o tym polityka prywatności.
- OpenFreeMap nie gwarantuje dostępności. Gdy zawiedzie, okno wyboru pokazuje komunikat, a wyszukiwarka działa dalej; inny dostawca to tylko inny adres stylu.
- Apka wymaga nowej wersji natywnej: oba moduły zawierają kod natywny.
- **Zabezpieczenie:** `GymPicker.test.tsx` i `gyms.test.tsx` (znacznik, najbliższe najpierw, brak zgody, brak internetu) oraz fixture `gymNear`.
