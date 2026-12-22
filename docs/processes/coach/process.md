---
id: coach
diagrams:
  - overview
collection: coach.postman_collection.json
code:
  - backend/src/modules/coach/coach.routes.ts
  - backend/src/modules/coach/coach.schema.ts
  - backend/src/modules/coach/coach.controller.ts
  - backend/src/modules/coach/coach.service.ts
  - backend/src/modules/coach/coach.repository.ts
  - backend/src/modules/coach/planChanges.ts
  - backend/src/modules/push/push.routes.ts
  - backend/src/modules/push/push.schema.ts
  - backend/src/modules/push/push.service.ts
  - frontend/src/features/coach/CoachInviteDialog.tsx
  - frontend/src/features/coach/CoachRow.tsx
  - frontend/src/features/coach/PlanChangedDialog.tsx
  - frontend/src/features/coach/noticeText.ts
  - frontend/src/features/coach/PushRow.tsx
  - frontend/src/utils/push.ts
  - frontend/public/push-sw.js
  - frontend/src/features/coach/ClientsScreen.tsx
  - frontend/src/features/coach/ClientScreen.tsx
  - frontend/src/features/coach/ClientPlanEditor.tsx
  - frontend/src/features/coach/ClientProgress.tsx
  - frontend/src/features/coach/ClientExercise.tsx
  - frontend/src/features/coach/trainedExercises.ts
  - frontend/src/features/coach/clientPlanDraft.ts
  - frontend/src/utils/workoutPlanSnapshot.ts
  - mobile/src/features/coach/ClientsScreen.tsx
  - mobile/src/features/coach/ClientScreen.tsx
  - mobile/src/features/coach/ClientPlanEditor.tsx
  - mobile/src/features/coach/ClientProgress.tsx
  - mobile/src/features/coach/ClientExercise.tsx
  - mobile/src/features/coach/clientPlanDraft.ts
  - mobile/src/features/coach/trainedExercises.ts
  - mobile/src/features/coach/coachApi.ts
  - mobile/src/domain/planChanges.ts
  - mobile/src/features/coach/CoachInviteModal.tsx
  - mobile/src/features/coach/CoachRow.tsx
  - mobile/src/features/coach/PlanChangedDialog.tsx
  - mobile/src/domain/coachNotice.ts
---

# Coach and trainee

## How it works, step by step

Picture: [`overview.svg`](diagrams/en/overview.svg) ([Polish version](diagrams/pl/overview.svg)). A coach arranges the
training plans of other people on their accounts (ADR 074). The trainee sees who the coach is and, once, what changed.

1. **Invitation.** The coach gets a code, valid 7 days and good for one person, and sends it any way they like.
2. **Consent.** The trainee enters the code, sees who invites and agrees or not. Before that nothing is shared. A person has at most one coach.
3. **Plans.** The coach opens the trainee's plans, changes one or makes a new one, and sends the whole plan at once. It lands on the trainee's account. The coach can also make another plan active and delete any plan except the active one. Next to the plans, "Postępy" shows the trainee's finished workouts and records, read only.
4. **Message.** Each send leaves the trainee one message: what changed on which day, the new version, the new active plan. Closing it on one device closes it everywhere. In the PWA the trainee can also turn on a phone notification that says only that the plan changed.
5. **End.** Either side ends the cooperation; the access is gone at once and the plans stay with the trainee.

The rest of this section is the technical description.

## Purpose

`CoachLink` is an invitation (`PENDING`) or a cooperation (`ACTIVE`, then `ENDED`); `CoachPlanNotice` is one message.
Tests: [`e2e/coach.postman_collection.json`](e2e/coach.postman_collection.json). Contract:
`backend/src/modules/coach/API.md` and `docs/api/openapi.yaml`.

## Rules

- **Access.** Every coach request needs an `ACTIVE` link, otherwise 403 `Ta osoba nie jest Twoim podopiecznym`. The coach never gets the e-mail, phone, body weight, gyms, machines, notes or a running workout.
- **Code.** Unknown, used and expired answer the same 404 `Kod jest nieprawidłowy lub wygasł`; the own code 400 `To Twój własny kod. Wyślij go podopiecznemu`; a person with a coach 409 `Masz już trenera. Najpierw zakończ współpracę`. 20 tries per 15 minutes.
- **Send.** All or nothing. Changed exercises, their order or the set of days move every day to one new version; names, day order, extra days, alternatives and supersets do not. Removed days keep their workouts, which only lose the link to the plan.
- **Refusals of a send:** 409 `Plan zmienił się w trakcie edycji` (the trainee changed the plan after the coach loaded it), 400 `Nic się nie zmieniło`, 400 `Ta osoba ma już plan o tej nazwie`, 400 `Plan zawiera ćwiczenia, których ta osoba nie ma` (only shared exercises and the trainee's own).
- **Active plan.** Deleting it is refused: 409 `To aktywny plan. Najpierw ustaw tej osobie inny`.
- **Late offline changes.** A trainee's offline change of the plan, its version, its deletion or the active plan made before the send answers `superseded`; a day added or copied to that plan is `rejected` (`conflict`); a later change applies. After a `superseded` deletion the server sends the plan's workouts to the phone again, because the phone has already cleared their link to the plan. An offline choice of an active plan that no longer exists also answers `superseded`.
- **Coach's side (PWA and app, online).** Settings → "Zostań trenerem", then "Podopieczni" in the menu (shown to somebody with a trainee or a valid invitation). The invitation link always opens the PWA; the app shares it with the system sheet. Changes gather in a draft kept on that device (browser or phone, not shared between them) per coach, trainee and plan (`gymgate_coach_draft:*`), also over a logout; "Wyślij podopiecznemu" shows the same summary the trainee will read. After a 409 the coach loads the present plan or sends the own version on top of it; after a 404 (the trainee deleted the plan) the draft goes as a new plan or is deleted. Drafts of people who are no longer trainees go away with the next look at the list, all of them with the account. A refused or failed send keeps the draft.
- **Progress (PWA and app, online, read only).** `GET /clients/:clientId/workouts` returns all completed workouts with sets. "Postępy" shows workouts per week (8 weeks), muscles, exercises with records, the history, and per exercise the chart and sessions, with the same calculations as the user's own statistics. Without the body weight a bodyweight exercise has reps and added load and no estimated 1RM; without gyms, results from different machines are together. The exercise screen says so.
- **Trainee's side (PWA and app).** Settings → "Trener": the code, the consent question, "Zakończ współpracę". The PWA also opens the question from a link `/#trener=<code>` after login (the code waits in the tab's sessionStorage until the question is closed); the app takes only the typed code. "Trener zmienił Twój plan" lists all unread messages, newest first; the PWA asks for them when it opens or comes back to the front, the app after a sync. Never during a workout; the app also waits until the workout's summary and any other window is closed. Only "OK" and "Zobacz plan" mark them read: a tap outside hides them until the next start. A renamed plan shows its former name.
- **Phone notifications (PWA only, ADR 075).** Settings → "Powiadomienia o zmianach planu", shown to somebody with a coach when the browser and the server can do it (without a coach only while on, to turn it off); off by default. After a send, a new active plan or a deletion the server sends an empty signal to the trainee's browsers and does not wait for it; a failure changes nothing for the coach. The device shows a fixed text, a tap opens the app. Logging out or signing in as somebody else ends it on that device. On an iPhone it needs the app on the home screen.
- **Running workout.** The device keeps the plan day the workout started with and takes hints, swaps, pairs, skips and progress from it until the workout ends (PWA: `gymgate_start_plan` in localStorage; app: `workouts.start_plan`). The user's own edit of the plan refreshes it; a workout continued on another device follows the live plan.

## Not covered by the collection

- An expired code (needs the real clock), the rate limit and late offline changes: covered by `coach.itest.ts`.
- Phone notifications: `push.itest.ts` (server) and `push.test.ts` (browser).

<!-- PL -->

# Trener i podopieczny

## Jak to działa, krok po kroku

Obrazek: [`overview.svg`](diagrams/pl/overview.svg) (po angielsku: [wersja angielska](diagrams/en/overview.svg)). Trener układa plany
treningowe innym osobom na ich kontach (ADR 074). Podopieczny widzi, kto jest trenerem, i jeden raz, co się zmieniło.

1. **Zaproszenie.** Trener dostaje kod, ważny 7 dni i dla jednej osoby, i wysyła go, jak chce.
2. **Zgoda.** Podopieczny wpisuje kod, widzi, kto zaprasza, i zgadza się albo nie. Wcześniej nic nie jest udostępnione. Jedna osoba ma najwyżej jednego trenera.
3. **Plany.** Trener otwiera plany podopiecznego, zmienia któryś albo tworzy nowy i wysyła cały plan naraz. Plan trafia na konto podopiecznego. Trener może też ustawić inny plan jako aktywny i usunąć każdy plan oprócz aktywnego. Obok planów „Postępy” pokazują zakończone treningi i rekordy podopiecznego, tylko do odczytu.
4. **Wiadomość.** Każda wysyłka zostawia podopiecznemu jedną wiadomość: co zmieniło się w którym dniu, nową wersję, nowy aktywny plan. Zamknięcie na jednym urządzeniu zamyka ją wszędzie. W PWA podopieczny może też włączyć powiadomienie na telefon, które mówi tylko, że plan się zmienił.
5. **Koniec.** Każda strona może zakończyć współpracę; dostęp znika od razu, a plany zostają u podopiecznego.

Reszta tej części to opis techniczny.

## Cel

`CoachLink` to zaproszenie (`PENDING`) albo współpraca (`ACTIVE`, potem `ENDED`); `CoachPlanNotice` to jedna wiadomość.
Testy: [`e2e/coach.postman_collection.json`](e2e/coach.postman_collection.json). Kontrakt:
`backend/src/modules/coach/API.md` i `docs/api/openapi.yaml`.

## Reguły

- **Dostęp.** Każde żądanie trenera wymaga powiązania `ACTIVE`, inaczej 403 `Ta osoba nie jest Twoim podopiecznym`. Trener nigdy nie dostaje e-maila, telefonu, wagi ciała, siłowni, maszyn, notatek ani trwającego treningu.
- **Kod.** Nieznany, użyty i wygasły dają to samo 404 `Kod jest nieprawidłowy lub wygasł`; własny kod 400 `To Twój własny kod. Wyślij go podopiecznemu`; osoba z trenerem 409 `Masz już trenera. Najpierw zakończ współpracę`. 20 prób na 15 minut.
- **Wysyłka.** Wszystko albo nic. Zmiana ćwiczeń, ich kolejności albo zestawu dni przenosi każdy dzień na jedną nową wersję; nazwy, kolejność dni, dni dodatkowe, alternatywy i superserie nie. Treningi usuniętych dni zostają i tracą tylko powiązanie z planem.
- **Odmowy wysyłki:** 409 `Plan zmienił się w trakcie edycji` (podopieczny zmienił plan po wczytaniu przez trenera), 400 `Nic się nie zmieniło`, 400 `Ta osoba ma już plan o tej nazwie`, 400 `Plan zawiera ćwiczenia, których ta osoba nie ma` (tylko ćwiczenia wspólne i własne podopiecznego).
- **Aktywny plan.** Nie można go usunąć: 409 `To aktywny plan. Najpierw ustaw tej osobie inny`.
- **Spóźnione zmiany offline.** Zmiana planu, jego wersji, usunięcie albo wybór aktywnego planu zrobione offline przez podopiecznego przed wysyłką dają `superseded`; dzień dodany albo skopiowany do tego planu jest odrzucany (`rejected`, `conflict`); późniejsze zmiany działają. Po usunięciu z odpowiedzią `superseded` serwer wysyła telefonowi treningi tego planu jeszcze raz, bo telefon zdążył już skasować ich powiązanie z planem. Wybrany offline aktywny plan, którego już nie ma, też daje `superseded`.
- **Strona trenera (PWA i aplikacja, online).** Ustawienia → „Zostań trenerem”, potem „Podopieczni” w menu (widzi je ktoś, kto ma podopiecznego albo ważne zaproszenie). Link z zaproszeniem zawsze otwiera PWA; aplikacja wysyła go systemowym udostępnianiem. Zmiany zbierają się w szkicu na tym urządzeniu (przeglądarka albo telefon, nie przechodzą między nimi), osobno dla trenera, podopiecznego i planu (`gymgate_coach_draft:*`), także po wylogowaniu; „Wyślij podopiecznemu” pokazuje to samo podsumowanie, które przeczyta podopieczny. Po 409 trener wczytuje aktualny plan albo wysyła na niego swoją wersję; po 404 (podopieczny usunął plan) szkic idzie jako nowy plan albo jest usuwany. Szkice osób, które nie są już podopiecznymi, znikają przy następnym wejściu na listę, a wszystkie razem z kontem. Odrzucona lub nieudana wysyłka zostawia szkic.
- **Postępy (PWA i aplikacja, online, do odczytu).** `GET /clients/:clientId/workouts` zwraca wszystkie zakończone treningi z seriami. „Postępy” pokazują treningi w tygodniu (8 tygodni), mięśnie, ćwiczenia z rekordami, historię, a po wejściu w ćwiczenie wykres i sesje; obliczenia są te same co we własnych statystykach. Bez wagi ciała ćwiczenie z ciężarem własnym ma powtórzenia i dołożony ciężar, bez szacowanego 1RM; bez siłowni wyniki z różnych maszyn są razem. Ekran ćwiczenia o tym mówi.
- **Strona podopiecznego (PWA i aplikacja).** Ustawienia → „Trener”: kod, pytanie o zgodę, „Zakończ współpracę”. PWA otwiera pytanie także z linku `/#trener=<code>` po zalogowaniu (kod czeka w sessionStorage karty do zamknięcia pytania); aplikacja przyjmuje tylko wpisany kod. „Trener zmienił Twój plan” pokazuje wszystkie nieprzeczytane wiadomości, od najnowszej; PWA pyta o nie po otwarciu i po powrocie na wierzch, aplikacja po synchronizacji. Nigdy w trakcie treningu; aplikacja czeka też, aż zamkną się podsumowanie treningu i każde inne okno. Przeczytane robią je tylko „OK” i „Zobacz plan”: dotknięcie obok chowa je do następnego uruchomienia. Plan ze zmienioną nazwą pokazuje poprzednią.
- **Powiadomienia na telefon (tylko PWA, ADR 075).** Ustawienia → „Powiadomienia o zmianach planu”, widoczne dla osoby z trenerem, gdy przeglądarka i serwer to potrafią (bez trenera tylko włączone, żeby dało się je wyłączyć); domyślnie wyłączone. Po wysyłce, zmianie aktywnego planu albo usunięciu serwer wysyła pusty sygnał do przeglądarek podopiecznego i na niego nie czeka; awaria niczego nie zmienia u trenera. Urządzenie pokazuje stały tekst, dotknięcie otwiera aplikację. Wylogowanie albo zalogowanie kogoś innego kończy je na tym urządzeniu. Na iPhonie wymaga aplikacji na ekranie początkowym.
- **Trwający trening.** Urządzenie pamięta dzień planu, z którym trening się zaczął, i bierze z niego podpowiedzi, zamiany, pary, pominięcia i postęp do końca treningu (PWA: `gymgate_start_plan` w localStorage; aplikacja: `workouts.start_plan`). Własna edycja planu go odświeża; trening kontynuowany na innym urządzeniu idzie za bieżącym planem.

## Czego kolekcja nie obejmuje

- Wygasły kod (wymaga prawdziwego zegara), limit prób i spóźnione zmiany offline: pokrywa je `coach.itest.ts`.
- Powiadomienia na telefon: `push.itest.ts` (serwer) i `push.test.ts` (przeglądarka).
