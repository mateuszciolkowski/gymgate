# Product

<!-- impeccable:product-schema 1 -->

## Platform

ios

## Users

Te same osoby i konta co w PWA: trenujący siłowo, z telefonem w ręku między seriami, często bez zasięgu. Pełny opis produktu: `../PRODUCT.md`.

## Product Purpose

Natywna aplikacja GymGate (Expo, React Native). Robi to samo co PWA na tym samym backendzie, ale zapisuje najpierw na telefonie i działa w całości bez sieci. Wydawana jest na iPhone'a; Android się buduje, ale nie jest sprawdzany.

## Capabilities and Constraints

- Wygląd i zachowanie są wspólne z PWA: `../DESIGN.md`. Różnica między klientami wymaga wpisu w `docs/DECYZJE.md`, a lista zgodności jest w `docs/PARYTET.md`.
- Systemowe są: gest cofania, `Alert`, udostępnianie, haptyka, Live Activity i skalowanie tekstu (do 1,3 na wierszach serii).
- Własny dolny pasek i klawiatura cyfr są świadomym wyborem, wspólnym z PWA. Nie zamieniaj ich na systemowe przy okazji innej zmiany.
- Motywy w `src/theme/themes.generated.ts` są generowane z `../frontend/src/index.css` i nie edytuje się ich ręcznie.

## Product Principles

Jak w `../PRODUCT.md`: zero tarcia na sali, niezawodność offline, spójność danych, czytelność i zasięg kciuka.
