# Trener, etap 3: plan

> Wykonanie: superpowers:executing-plans, w tej sesji, jeden świeży recenzent przed każdym scaleniem.

**Goal:** panel trenera w natywnej apce i powiadomienie na telefon o zmianie planu.

**Spec:** `docs/superpowers/specs/2026-12-22-trener-etap-3-design.md`

## Global Constraints

- Teksty jak w PWA (`frontend/src/features/coach/`), po polsku; kod i komentarze po angielsku.
- API trenera bez zmian; migracja tylko dodaje tabelę.
- Trener nie dostaje nic ponad etapy 1 i 2; własne ćwiczenia trenera nie trafiają do cudzego planu.

## Review Focus

- Odpowiedź serwera dla poprzedniej osoby po przejściu do następnej: nie może się pokazać.
- Utracona odpowiedź po udanej wysyłce: bez drugiej wersji i drugiej wiadomości.
- „Wstecz” (gest, Android) w widoku dnia i wyborze ćwiczenia: jeden widok wstecz, szkic zostaje.
- Wspólny telefon: po wylogowaniu powiadomienia poprzedniej osoby nie przychodzą.
- Dostawca powiadomień nie odpowiada: wysyłka planu odpowiada od razu.

## PR A: panel w apce

1. **Domena.** `mobile/src/domain/{planChanges,clientPlanDraft,trainedExercises}.ts` z testami; `planChanges` na fixture `coachChanges.json` (`changes`).
2. **Wspólny edytor ćwiczeń.** `features/plans/PlanItemsEditor.tsx` wyjęty z `PlanFormScreen` (`items`, `onChange(update)`, `exercises`, `onAdd`, `onAddAlternative`); `ExerciseList` dostaje `exercises` (cudza lista, bez własnej historii). Testy formularza przechodzą bez zmian.
3. **Lista.** `ClientsScreen`, trasa `/clients`, wiersz w Ustawieniach, pozycja w menu bocznym, `coachApi.ts`, `coachStore.ts`.
4. **Osoba i edytor.** `ClientScreen`, `ClientPlanEditor`, trasa `/client`, szkice w `expo-sqlite/kv-store`.
5. **Postępy.** `ClientProgress`, `ClientExercise`; karta „Ostatnie sesje” wyjęta z `StatsExerciseScreen`.
6. **Dokumenty.** D-103 (zastępuje D-102), PARYTET, `docs/processes/coach`.

## PR B: powiadomienia

1. **Serwer.** Tabela `push_devices`, moduł `push` (`GET /key`, `POST /devices`, `POST /devices/remove`), wysyłka VAPID bez treści po zatwierdzeniu transakcji; ADR 075, OpenAPI, API.md, Postman, `docs/database`.
2. **PWA.** `push-sw.js` dołączony do service workera, wiersz w Ustawieniach, usunięcie adresu przy wylogowaniu, polityka prywatności 1.3.
3. **Dla właściciela.** Klucze VAPID na serwerze; push w apce po założeniu płatnego konta Apple.
