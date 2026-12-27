---
paths: [frontend/src/utils/planFamilies.ts, mobile/src/domain/planFamilies.ts, frontend/src/features/plans/components/PlanCard.tsx, mobile/src/features/plans/PlanCard.tsx, frontend/src/features/plans/components/PlansScreen.tsx, mobile/src/features/plans/PlansScreen.tsx, shared/parity/planFamilies.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-27
---

# ADR 117 — One Card per Ready Plan, with the Person and the Days Switched Inside

Partly supersedes ADR 058 (point 2, the filter) and 113 (point 2).

## Context

There are 26 ready plans now. The owner does not want them to look like many separate plans: a plan is one, and its variants are switched in it, by the number of days and also by woman or man.

## Decision

1. **"Gotowe" shows one card per plan:** FBW, Góra/dół, Push-pull-legs and "Dół Kobieta". An open card has "Kobieta / Mężczyzna" and under it "Ile dni w tygodniu"; on a wide window they stand side by side. A switch with one choice is not shown. A plan for women only stands last, so it is not the one that opens for a man.
2. **The person is one choice for all cards**, because it is the same user; the days are picked on each card. Changing the person keeps the number of days when the plan has it, else the original plan shows.
3. **The filter "Wszystkie / Kobieta / Mężczyzna / Dla każdego" is gone:** with four cards it only repeated the switch.
4. **Under the name stands what the plan offers** ("2, 3 lub 4 dni · Kobieta i mężczyzna"), the same on a closed and an open card.
5. Plans stay separate rows in the database, grouped by their name as in ADR 113. The copy keeps the full name of the variant.

## Alternative considered

- One plan with variants in the database: a new model in the backend, the sync and both clients, which installed app builds would not understand.

## Consequences

- A built-in plan renamed by an admin still leaves its group.
- **Guardrail:** `planFamilies.json` and the Plany tests in both clients.

---

<!-- PL -->

# ADR 117 — Jedna karta na gotowy plan, osoba i dni przełączane w środku

Częściowo zastępuje ADR 058 (punkt 2, filtr) i 113 (punkt 2).

## Kontekst

Gotowych planów jest teraz 26. Właściciel nie chce, żeby wyglądały jak wiele osobnych planów: plan jest jeden, a warianty przełącza się w nim, według liczby dni, a także kobieta albo mężczyzna.

## Decyzja

1. **„Gotowe” pokazuje jedną kartę na plan:** FBW, Góra/dół, Push-pull-legs i „Dół Kobieta”. Otwarta karta ma „Kobieta / Mężczyzna”, a pod tym „Ile dni w tygodniu”; w szerokim oknie stoją obok siebie. Przełącznika z jedną możliwością nie widać. Plan tylko dla kobiet stoi na końcu, żeby to nie on otwierał się mężczyźnie.
2. **Osoba to jeden wybór dla wszystkich kart**, bo to ten sam użytkownik; dni wybiera się na każdej karcie. Zmiana osoby zostawia liczbę dni, jeśli plan ją ma, a inaczej pokazuje plan podstawowy.
3. **Filtra „Wszystkie / Kobieta / Mężczyzna / Dla każdego” już nie ma:** przy czterech kartach tylko powtarzał przełącznik.
4. **Pod nazwą stoi to, co plan oferuje** („2, 3 lub 4 dni · Kobieta i mężczyzna”), tak samo na zamkniętej i otwartej karcie.
5. W bazie plany zostają osobnymi wierszami, łączonymi po nazwie jak w ADR 113. Kopia zachowuje pełną nazwę wariantu.

## Rozważona alternatywa

- Jeden plan z wariantami w bazie: nowy model w backendzie, synchronizacji i obu klientach, którego zainstalowane wersje apki by nie rozumiały.

## Konsekwencje

- Plan wbudowany, któremu admin zmieni nazwę, nadal wypada ze swojej grupy.
- **Zabezpieczenie:** `planFamilies.json` i testy ekranu Plany w obu klientach.
