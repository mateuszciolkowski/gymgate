---
paths: [shared/parity/liftedKg.json, frontend/src/utils/liftedKg.ts, mobile/src/domain/liftedKg.ts, frontend/src/components/lifted/LiftedFact.tsx, frontend/src/components/lifted/ThingPicture.tsx, mobile/src/ui/ThingPicture.tsx, mobile/src/features/workouts/LiftedFact.tsx, frontend/src/features/workouts/components/HomeScreen.tsx, mobile/src/features/workouts/HomeScreen.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 120 — A Fun Fact with the Lifted Kilograms on Start

Partly supersedes ADR 119 (point 1, "nothing on Start").

## Context

The owner liked the lifted kilograms and asked for them on the main screen as a fun fact, e.g. what was lifted in the last 3 weeks compared to some thing.

## Decision

1. **One quiet card "Ciekawostka" on Start**, below the training, the weight and the hints, above the article: a drawing, the period and one sentence ("Ciekawostka · ostatnie 3 tygodnie", "Udało się podnieść tyle, ile ważą 2 autobusy"). A tap shows the kilograms.
2. **Every fourth day, each time a new one:** the owner wants it from time to time, not always. The period changes (7 days, 3 weeks, 3 months, since the beginning), then the thing. It comes from the date, so both clients show the same. A longer period that adds nothing to a shorter one is skipped, and a thing is used only when it comes out as 1 to 30 pieces.
3. **Not shown** with a workout in progress, and when nothing heavier than a washing machine was lifted.
4. **Coloured drawings with a dark outline**, close to the exercise photos, instead of flat silhouettes, here and in ADR 119: eight pictures (150 kB together) drawn over renders of 3D models under CC BY 4.0, all with the same light, camera and direction. The author stands under the picture, the list is in `assets/things/CREDITS.md`.

## Consequences

- Counted on the device; no change in the backend, database or sync.
- **Guardrail:** `fact` in `shared/parity/liftedKg.json`; `LiftedFact.test.tsx` in both clients.

---

<!-- PL -->

# ADR 120 — Ciekawostka z podniesionymi kilogramami na Starcie

Częściowo zastępuje ADR 119 (punkt 1, „nic na Starcie”).

## Kontekst

Właścicielowi spodobały się podniesione kilogramy i chce je na ekranie głównym jako ciekawostkę, np. ile udało się podnieść przez ostatnie 3 tygodnie w porównaniu do jakiejś rzeczy.

## Decyzja

1. **Jedna cicha karta „Ciekawostka” na Starcie**, pod treningiem, wagą i podpowiedziami, nad artykułem: rysunek, okres i jedno zdanie („Ciekawostka · ostatnie 3 tygodnie”, „Udało się podnieść tyle, ile ważą 2 autobusy”). Stuknięcie pokazuje kilogramy.
2. **Co czwarty dzień, za każdym razem inna:** właściciel chce ją co jakiś czas, nie zawsze. Zmienia się okres (7 dni, 3 tygodnie, 3 miesiące, od początku), a potem rzecz. Wynika to z daty, więc oba klienty pokazują to samo. Dłuższy okres, który nic nie dodaje do krótszego, jest pomijany, a rzecz pojawia się tylko, gdy wychodzi od 1 do 30 sztuk.
3. **Nie ma jej** przy treningu w toku ani gdy nie podniesiono więcej, niż waży pralka.
4. **Kolorowe rysunki z ciemnym konturem**, bliskie zdjęciom ćwiczeń, zamiast płaskich sylwetek, tu i w ADR 119: osiem obrazków (razem 150 kB) narysowanych na renderach modeli 3D na licencji CC BY 4.0, wszystkie w tym samym świetle, ujęciu i kierunku. Autor jest podpisany pod obrazkiem, a lista jest w `assets/things/CREDITS.md`.

## Konsekwencje

- Liczone na urządzeniu; bez zmian w backendzie, bazie i synchronizacji.
- **Zabezpieczenie:** `fact` w `shared/parity/liftedKg.json`; `LiftedFact.test.tsx` w obu klientach.
