---
paths: [backend/src/modules/share/**, frontend/src/features/share/**, frontend/src/utils/workoutShare.ts, mobile/src/features/workouts/SharePanel.tsx, frontend/public/polityka-prywatnosci.html]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-30
---

# ADR 156 — A Workout Can Be Shared as a Link

Adds to [ADR 104](104-share-a-workout-as-a-picture.md): next to the picture.

## Context

A user asked for a link to a finished workout that shows what was achieved and invites to the app (#661). It is the first page with a person's training that anyone can open, so what it shows had to be agreed. The owner chose the version with weights.

## Decision

1. **"Udostępnij"** in the summary and under every finished workout opens one window with "Link" and "Zdjęcie". The link is made only on a tap, and "Wyłącz link" stands in the same place.
2. **The page `/trening/<token>`** shows the first name, the workout's name, day and duration, the exercises with sets, weights and records, the lifted kilograms, and "Trenuj z GymGate". It never has the last name, gym, notes, body weight or hour. Warm-up sets are not shown.
3. **The server decides what goes out:** the public endpoint selects these fields only. The token is random (128 bits), the page is hidden from search engines and never cached, and the link does not expire by itself.
4. **It shows the workout as it is now:** a correction is visible, and a workout opened again is not shown until it is finished.

## Alternatives considered

- A copy saved when the link is made: a mistake would stay public after it was corrected.
- Making the link offline in the app: the address would not work until the next sync.

## Consequences

- The names of the workout and of own exercises are visible to whoever has the link, as typed.
- Both clients need the internet for the link; the picture still works offline.
- Records count only earlier workouts, so the page may differ from the app when an older workout is added later.
- The privacy policy (1.10) describes it.
- **Guardrail:** `share.itest.ts`, `share.test.tsx` (PWA), `sharePanel.test.tsx` (app).

<!-- PL -->

# ADR 156 — Trening można udostępnić linkiem

Uzupełnia [ADR 104](104-share-a-workout-as-a-picture.md): obok zdjęcia.

## Kontekst

Użytkownik poprosił o link do zakończonego treningu, który pokazuje osiągnięcia i zachęca do aplikacji (#661). To pierwsza strona z czyimś treningiem, którą może otworzyć każdy, więc trzeba było ustalić, co na niej widać. Właściciel wybrał wersję z ciężarami.

## Decyzja

1. **„Udostępnij”** w podsumowaniu i pod każdym zakończonym treningiem otwiera jedno okno z „Link” i „Zdjęcie”. Link powstaje dopiero po dotknięciu, a „Wyłącz link” jest w tym samym miejscu.
2. **Strona `/trening/<token>`** pokazuje imię, nazwę treningu, dzień i czas trwania, ćwiczenia z seriami, ciężarami i rekordami, podniesione kilogramy oraz „Trenuj z GymGate”. Nigdy nie ma na niej nazwiska, siłowni, notatek, masy ciała ani godziny. Serii rozgrzewkowych nie widać.
3. **O tym, co wychodzi, decyduje serwer:** publiczny adres wybiera tylko te pola. Token jest losowy (128 bitów), strona jest ukryta przed wyszukiwarkami i nigdy nie trafia do pamięci podręcznej, a link sam nie wygasa.
4. **Pokazuje trening taki, jaki jest teraz:** poprawkę widać, a trening otwarty ponownie nie jest widoczny do zakończenia.

## Rozważone alternatywy

- Kopia zapisana przy tworzeniu linku: błąd zostałby publiczny mimo poprawienia.
- Tworzenie linku w apce bez internetu: adres nie działałby do następnej synchronizacji.

## Konsekwencje

- Nazwy treningu i własnych ćwiczeń widzi każdy, kto ma link, tak jak zostały wpisane.
- Oba klienty potrzebują internetu do linku; zdjęcie dalej działa offline.
- Rekordy liczą się tylko względem wcześniejszych treningów, więc strona może różnić się od aplikacji po późniejszym dopisaniu starszego treningu.
- Opisuje to polityka prywatności (1.10).
- **Zabezpieczenie:** `share.itest.ts`, `share.test.tsx` (PWA), `sharePanel.test.tsx` (apka).
