---
paths: [backend/src/modules/gym-photo/**, frontend/src/features/exercises/components/GymPhoto.tsx, frontend/src/utils/gymPhoto.ts, mobile/src/features/workouts/GymPhoto.tsx, mobile/src/features/workouts/gymPhotoApi.ts]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR-105 – The User's Own Photo of a Machine, per Exercise and Gym

## Context

The same exercise is done on a different machine in every gym. A user asked to add their own photo for each pair of exercise and gym (#502). Until now the only photos were the built-in ones, shipped as files with the backend; there was no place for files of users.

## Decision

1. **One photo per user, exercise and gym**, private: only its owner sees it. Not per named machine (#304), because the request is about the place and most exercises have one machine there.
2. **It is seen where it is needed**: in the photo window of an exercise in a workout that has a gym, on the tab "Moje zdjęcie" next to "Ćwiczenie".
3. **The device makes it small** (1280 px, JPEG) and sends it as base64 in JSON. Drawing it again also drops the place and time stored in the file.
4. **It is kept in the database**, in `exercise_gym_photos`: no new service, and the backup, the account export and the account's deletion cover it.
5. **Online only.** It is not in sync and not in the app's local database, unlike other writes: photos would make every first sync heavy. Without a network the window says so and changes nothing.
6. Limits: 500 000 characters per photo, 200 photos per user.

## Alternative considered

- A file storage (Supabase Storage, S3): the right place with many users; today it means a new service, keys and rules for a few hundred small photos.
- Files next to the built-in ones: they are public, and a deploy replaces the folder.

## Consequences

- The app gets `expo-image-picker` and `expo-image-manipulator`, and asks for the camera and photos: a new native build.
- When the table grows to a few hundred megabytes, move the images to a file storage; the API can stay as it is.
- **Guardrail:** `gymPhoto.itest.ts`, `GymPhoto.test.tsx` in both clients.

<!-- PL -->

# ADR-105 – Własne zdjęcie maszyny, osobno dla ćwiczenia i siłowni

## Kontekst

To samo ćwiczenie robi się na każdej siłowni na innej maszynie. Użytkownik poprosił o własne zdjęcie dla każdej pary ćwiczenie i siłownia (#502). Dotąd były tylko zdjęcia wbudowane, wdrażane jako pliki razem z backendem; na pliki użytkowników nie było miejsca.

## Decyzja

1. **Jedno zdjęcie na użytkownika, ćwiczenie i siłownię**, prywatne: widzi je tylko właściciel. Nie na nazwaną maszynę (#304), bo prośba dotyczy miejsca, a większość ćwiczeń ma tam jedną maszynę.
2. **Widać je tam, gdzie jest potrzebne**: w oknie zdjęć ćwiczenia w treningu z wybraną siłownią, na zakładce „Moje zdjęcie” obok „Ćwiczenie”.
3. **Urządzenie je zmniejsza** (1280 px, JPEG) i wysyła jako base64 w JSON. Ponowne narysowanie usuwa też miejsce i czas zapisane w pliku.
4. **Leży w bazie**, w `exercise_gym_photos`: bez nowej usługi, a kopia zapasowa, eksport konta i usunięcie konta je obejmują.
5. **Tylko online.** Nie ma go w synchronizacji ani w lokalnej bazie apki, inaczej niż przy innych zapisach: zdjęcia obciążyłyby każdą pierwszą synchronizację. Bez internetu okno o tym mówi i niczego nie zmienia.
6. Limity: 500 000 znaków na zdjęcie, 200 zdjęć na użytkownika.

## Rozważana alternatywa

- Magazyn plików (Supabase Storage, S3): właściwe miejsce przy wielu użytkownikach; dziś to nowa usługa, klucze i zasady dla kilkuset małych zdjęć.
- Pliki obok wbudowanych: są publiczne, a wdrożenie podmienia folder.

## Konsekwencje

- Apka dostaje `expo-image-picker` i `expo-image-manipulator` oraz pyta o aparat i zdjęcia: nowy natywny build.
- Gdy tabela urośnie do kilkuset megabajtów, przenieść obrazy do magazynu plików; API może zostać bez zmian.
- **Zabezpieczenie:** `gymPhoto.itest.ts`, `GymPhoto.test.tsx` w obu klientach.
