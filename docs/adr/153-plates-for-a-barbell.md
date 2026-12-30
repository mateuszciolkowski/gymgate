---
paths: [frontend/src/utils/plates.ts, frontend/src/features/workouts/components/workout-detail/PlatesLine.tsx, mobile/src/domain/plates.ts, mobile/src/features/workouts/PlatesLine.tsx, shared/parity/plates.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 153 — Plates for a Barbell, Off Until Switched On

## Context

With a barbell you have to work out in your head what goes on each side (#588). The maths is simple, but the bar is not always 20 kg, and then the line would be wrong. The owner wants it as an option that is off by default.

## Decision

1. **A switch "Talerze na sztangę"** in Ustawienia → "Podpowiedzi i przerwa", off by default, on the device.
2. **A line under the choice before a set:** "Na stronę: 20 + 10 + 2,5 kg", for the weights on the buttons. One weight also gets a small drawing. Three or more of one plate are counted ("3 × 20"). What the plates cannot make is said ("brakuje 1 kg").
3. **The bar** is 20 kg, 10 kg for a curved one. A tap on the line changes it for that exercise (7.5, 10, 15, 20 or 25 kg), remembered on the device.
4. **A barbell is recognised by the name** ("sztang", "gryf", "martwy ciąg", without dumbbells, machines and T-bar), because the database knows only "free weight".
5. Only in kilograms. Plates: 20, 15, 10, 5, 2.5 and 1.25 kg.

## Alternatives considered

- Shown to everyone: more on the screen, and wrong for other bars until corrected.
- A "barbell" value in the database: installed apps do not know it, and own exercises would still need the name.

## Consequences

- An own exercise with a barbell but without it in the name gets no line.
- The bar weight does not follow the account to another device.
- **Guardrail:** `shared/parity/plates.json`, `PlatesLine.test.tsx` in both clients.

<!-- PL -->

# ADR 153 — Talerze na sztangę, wyłączone do czasu włączenia

## Kontekst

Przy sztandze trzeba w pamięci policzyć, co założyć na każdą stronę (#588). Liczenie jest proste, ale gryf nie zawsze waży 20 kg i wtedy linijka byłaby błędna. Właściciel chce tego jako opcji, domyślnie wyłączonej.

## Decyzja

1. **Przełącznik „Talerze na sztangę”** w Ustawienia → „Podpowiedzi i przerwa”, domyślnie wyłączony, na urządzeniu.
2. **Linijka pod wyborem przed serią:** „Na stronę: 20 + 10 + 2,5 kg”, dla ciężarów z przycisków. Przy jednym ciężarze jest też mały rysunek. Od trzech takich samych talerzy podaje ich liczbę („3 × 20”). Gdy talerzami nie da się czegoś złożyć, linijka to mówi („brakuje 1 kg”).
3. **Gryf** waży 20 kg, a łamany 10 kg. Dotknięcie linijki zmienia go dla tego ćwiczenia (7,5, 10, 15, 20 albo 25 kg), a wybór pamięta urządzenie.
4. **Sztangę poznajemy po nazwie** („sztang”, „gryf”, „martwy ciąg”, bez hantli, maszyn i T-bara), bo baza zna tylko „wolny ciężar”.
5. Tylko w kilogramach. Talerze: 20, 15, 10, 5, 2,5 i 1,25 kg.

## Rozważone alternatywy

- Widoczne dla wszystkich: więcej na ekranie i błędne przy innych gryfach, dopóki ktoś ich nie poprawi.
- Wartość „sztanga” w bazie: zainstalowane apki jej nie znają, a własne ćwiczenia i tak wymagałyby nazwy.

## Konsekwencje

- Własne ćwiczenie ze sztangą, które nie ma jej w nazwie, nie dostanie linijki.
- Waga gryfu nie przechodzi z kontem na inne urządzenie.
- **Zabezpieczenie:** `shared/parity/plates.json`, `PlatesLine.test.tsx` w obu klientach.
