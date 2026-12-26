---
paths: [frontend/src/utils/shareCard.ts, frontend/src/utils/shareWorkout.ts, mobile/src/domain/shareCard.ts, mobile/src/features/workouts/ShareCard.tsx, shared/parity/shareCard.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-104 – A Finished Workout Is Shared as a Picture Made on the Device

## Context

A user asked for a way to send the results of a workout, "maybe as a message with a picture" (#510). There was no way to share a workout at all.

## Decision

1. **"Udostępnij" in the workout summary** opens the system share sheet with a PNG. A browser that cannot share files saves the picture.
2. **The picture is made on the device**, so it works offline; nothing is uploaded and there is no public link.
3. **One description of the picture**, `shareCard`, returns rectangles and texts with their places. The PWA draws them on a canvas, the app with `react-native-svg`.
4. **It shows** the workout's name, date, time, number of exercises and sets, and the best set of up to seven exercises; records stay when there are more. No gym, no body weight, no name of the person.
5. The colours are always the same dark ones, because the picture is seen outside the app.

## Alternative considered

- A public page with a link: needs the backend, a way to take it back, and rules on who sees what.
- A screenshot of the summary: long workouts do not fit, and it takes the theme of the moment.

## Consequences

- The app gets `expo-sharing` and `expo-file-system`, so it needs a new native build.
- **Guardrail:** `shared/parity/shareCard.json` in both parity suites, `WorkoutSummaryModal.test.tsx` in both clients.

<!-- PL -->

# ADR-104 – Zakończony trening udostępnia się jako obrazek zrobiony na urządzeniu

## Kontekst

Użytkownik poprosił o możliwość wysłania wyników treningu, „może jako wiadomość ze zdjęciem” (#510). Treningu nie dało się w ogóle udostępnić.

## Decyzja

1. **„Udostępnij” w podsumowaniu treningu** otwiera systemowe okno udostępniania z plikiem PNG. Przeglądarka, która nie umie udostępniać plików, zapisuje obrazek.
2. **Obrazek powstaje na urządzeniu**, więc działa bez internetu; nic nie jest wysyłane na serwer i nie ma publicznego linku.
3. **Jeden opis obrazka**, `shareCard`, zwraca prostokąty i teksty z ich miejscami. PWA rysuje je na canvas, apka przez `react-native-svg`.
4. **Pokazuje** nazwę treningu, datę, czas, liczbę ćwiczeń i serii oraz najlepszą serię do siedmiu ćwiczeń; gdy jest ich więcej, rekordy zostają. Bez siłowni, wagi ciała i imienia.
5. Kolory są zawsze te same, ciemne, bo obrazek ogląda się poza aplikacją.

## Rozważana alternatywa

- Publiczna strona z linkiem: wymaga backendu, możliwości cofnięcia i zasad, kto co widzi.
- Zrzut podsumowania: długi trening się nie mieści, a wygląd zależy od motywu.

## Konsekwencje

- Apka dostaje `expo-sharing` i `expo-file-system`, więc potrzebuje nowego natywnego builda.
- **Zabezpieczenie:** `shared/parity/shareCard.json` w obu zestawach testów wspólnych reguł, `WorkoutSummaryModal.test.tsx` w obu klientach.
