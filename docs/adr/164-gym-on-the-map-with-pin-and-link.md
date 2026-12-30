---
paths: [frontend/src/features/admin/Gyms.tsx, frontend/src/features/gyms/PinMap.tsx, frontend/src/features/gyms/mapStyle.ts, frontend/src/utils/findAddress.ts, frontend/src/features/gyms/GymPicker.tsx, mobile/src/features/gyms/GymPicker.tsx, backend/src/modules/gym/gym.schema.ts, backend/src/modules/gym/gym.service.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 164 — An Admin Puts a Gym on the Map With a Pin and a Link

Adds to [ADR 018](018-gyms-list-and-workout-link.md), [ADR 019](019-gym-map-maplibre-openfreemap.md) and [ADR 110](110-admin-accounts-and-view.md).

## Context

A gym added in the admin panel had only a typed address, so it was missing on the map and in "W pobliżu". The owner wants it on the map, with the exact address and a link when there is one.

## Decision

1. **The panel finds the address** in OpenStreetMap (Nominatim), straight from the admin's browser, on "Pokaż na mapie" or at saving. The admin can move the pin; a pin moved by hand is not changed by a later edit of the address.
2. **An address that is not found does not stop saving;** the message says the gym is not on the map.
3. **`gyms.website`** is a new optional column, `http(s)://` only. Both clients show "Strona siłowni" under the chosen gym.
4. The API takes `latitude`, `longitude` and `website` from everyone who may change the gym; only the panel asks for them.

## Alternatives considered

- Finding the address on the server: one more outside service for it, for a few requests a month.
- Asking everyone who adds a gym: the public service is not meant for it, and a private gym is seen by one person.
- Typing coordinates: exact, but nobody has them at hand.

## Consequences

- Nominatim sees the admin's IP address and the address of the gym. Other people's clients never ask it.
- The app needs a new build to show the link; older ones ignore the field.
- **Guardrail:** `gym.itest.ts` (place, link, only web addresses), `adminPanel.test.tsx` (pin found, corrected and saved), `GymPicker.test.tsx` and `gyms.test.tsx` (link).

---

<!-- PL -->

# ADR 164 — Administrator stawia siłownię na mapie pinezką i dodaje link

Uzupełnia [ADR 018](018-gyms-list-and-workout-link.md), [ADR 019](019-gym-map-maplibre-openfreemap.md) i [ADR 110](110-admin-accounts-and-view.md).

## Kontekst

Siłownia dodana w panelu administratora miała tylko wpisany adres, więc brakowało jej na mapie i w „W pobliżu”. Właściciel chce ją mieć na mapie, z dokładnym adresem i linkiem, jeśli jest.

## Decyzja

1. **Panel szuka adresu** w OpenStreetMap (Nominatim), prosto z przeglądarki administratora, po „Pokaż na mapie” albo przy zapisie. Pinezkę można przesunąć; przesuniętej ręcznie nie zmienia późniejsza poprawka adresu.
2. **Nieznaleziony adres nie blokuje zapisu;** komunikat mówi, że siłowni nie ma na mapie.
3. **`gyms.website`** to nowa opcjonalna kolumna, tylko `http(s)://`. Oba klienty pokazują „Strona siłowni” pod wybraną siłownią.
4. API przyjmuje `latitude`, `longitude` i `website` od każdego, kto może zmienić siłownię; pyta o nie tylko panel.

## Rozważone alternatywy

- Szukanie adresu na serwerze: kolejna zewnętrzna usługa po jego stronie, dla kilku zapytań w miesiącu.
- Pytanie każdego, kto dodaje siłownię: publiczna usługa nie jest do tego, a prywatną siłownię widzi jedna osoba.
- Wpisywanie współrzędnych: dokładne, ale nikt nie ma ich pod ręką.

## Konsekwencje

- Nominatim widzi adres IP administratora i adres siłowni. Klienty innych osób nigdy go nie pytają.
- Link w apce wymaga nowego builda; starsze pomijają to pole.
- **Zabezpieczenie:** `gym.itest.ts` (miejsce, link, tylko adresy stron), `adminPanel.test.tsx` (pinezka znaleziona, poprawiona i zapisana), `GymPicker.test.tsx` i `gyms.test.tsx` (link).
