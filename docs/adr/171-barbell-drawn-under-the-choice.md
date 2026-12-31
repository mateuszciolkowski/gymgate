---
paths: [frontend/src/utils/plates.ts, frontend/src/features/workouts/components/workout-detail/PlatesLine.tsx, mobile/src/domain/plates.ts, mobile/src/features/workouts/PlatesLine.tsx, shared/parity/plates.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-31
---

# ADR 171 — One Barbell Drawn Under the Choice

Supersedes point 2 of [ADR 153](153-plates-for-a-barbell.md); the switch, the bar and the rest stay.

## Context

With two weights offered, the plates were two lines of text under the buttons, and the drawing was gone. The owner wants a well drawn barbell at the bottom with a large "20 + 15".

## Decision

1. **One whole barbell** under the buttons, as SVG, with the same plates on both ends. A heavier plate is taller and thicker; a very full bar gets thinner plates.
2. **Under it** a large "20 + 15" and "kg na stronę". What the plates cannot make is said there ("brakuje 1 kg"). Three or more of one plate are counted ("3 × 20").
3. **With two weights offered** a small switch above the barbell shows the other one. "Powtórz" is shown first.
4. **It stays low:** the switch and the bar ("Gryf 20 kg, zmień") share one line, so a workout fits on a phone without scrolling.

## Alternatives considered

- Plates inside the two buttons: the owner rejected it, the buttons were crowded.
- Two barbells: too tall for a phone.

## Consequences

- The card is taller, only for barbell exercises with the option on.
- **Guardrail:** `shared/parity/plates.json` (`text`, `drawn`), `PlatesLine.test.tsx` in both clients.

<!-- PL -->

# ADR 171 — Jedna sztanga narysowana pod wyborem

Zastępuje punkt 2 z [ADR 153](153-plates-for-a-barbell.md); przełącznik, gryf i reszta zostają.

## Kontekst

Przy dwóch proponowanych ciężarach talerze były dwiema linijkami tekstu pod przyciskami, a rysunek znikał. Właściciel chce na dole porządnie narysowanej sztangi z dużym „20 + 15”.

## Decyzja

1. **Jedna cała sztanga** pod przyciskami, jako SVG, z tymi samymi talerzami na obu końcach. Cięższy talerz jest wyższy i grubszy, a przy bardzo pełnym gryfie talerze są cieńsze.
2. **Pod nią** duże „20 + 15” i „kg na stronę”. Tam też jest, czego talerzami nie da się złożyć („brakuje 1 kg”). Od trzech takich samych talerzy podana jest liczba („3 × 20”).
3. **Przy dwóch ciężarach** mały przełącznik nad sztangą pokazuje ten drugi. Najpierw widać „Powtórz”.
4. **Blok jest niski:** przełącznik i gryf („Gryf 20 kg, zmień”) są w jednej linijce, żeby trening mieścił się na telefonie bez przewijania.

## Rozważone alternatywy

- Talerze w obu przyciskach: właściciel to odrzucił, w przyciskach było za ciasno.
- Dwie sztangi: za wysokie na telefon.

## Konsekwencje

- Karta jest wyższa, tylko w ćwiczeniach ze sztangą przy włączonej opcji.
- **Zabezpieczenie:** `shared/parity/plates.json` (`text`, `drawn`), `PlatesLine.test.tsx` w obu klientach.
