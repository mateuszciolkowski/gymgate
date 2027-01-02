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
  - backend/src/modules/coach/clientSettings.service.ts
  - backend/src/modules/coach/clientTips.service.ts
  - frontend/src/features/coach/CoachInviteDialog.tsx
  - frontend/src/features/coach/CoachRow.tsx
  - frontend/src/features/coach/PlanChangedCard.tsx
  - frontend/src/features/coach/useCoachNotices.ts
  - frontend/src/features/coach/noticeText.ts
  - frontend/src/features/coach/ClientsScreen.tsx
  - frontend/src/features/coach/ClientScreen.tsx
  - frontend/src/features/coach/ClientPlanEditor.tsx
  - frontend/src/features/coach/ClientProgress.tsx
  - frontend/src/features/coach/ClientExercise.tsx
  - frontend/src/features/coach/ClientSettings.tsx
  - frontend/src/features/coach/ClientTip.tsx
  - frontend/src/utils/coachTip.ts
  - frontend/src/features/coach/ClientWeight.tsx
  - frontend/src/features/coach/usePersonSettings.ts
  - frontend/src/features/coach/useClientSets.tsx
  - frontend/src/utils/personSets.ts
  - frontend/src/features/coach/SettingsChangedCard.tsx
  - frontend/src/features/coach/trainedExercises.ts
  - frontend/src/features/coach/clientPlanDraft.ts
  - frontend/src/utils/workoutPlanSnapshot.ts
  - mobile/src/features/coach/ClientsScreen.tsx
  - mobile/src/features/coach/ClientScreen.tsx
  - mobile/src/features/coach/ClientPlanEditor.tsx
  - mobile/src/features/coach/ClientProgress.tsx
  - mobile/src/features/coach/ClientExercise.tsx
  - mobile/src/features/coach/ClientSettings.tsx
  - mobile/src/features/coach/ClientTip.tsx
  - mobile/src/domain/coachTip.ts
  - mobile/src/features/coach/ClientWeight.tsx
  - mobile/src/features/coach/usePersonSettings.ts
  - mobile/src/features/coach/useClientSets.tsx
  - mobile/src/domain/personSets.ts
  - mobile/src/features/coach/SettingsChangedCard.tsx
  - mobile/src/features/coach/clientPlanDraft.ts
  - mobile/src/features/coach/trainedExercises.ts
  - mobile/src/features/coach/coachApi.ts
  - mobile/src/domain/planChanges.ts
  - mobile/src/features/coach/CoachInviteModal.tsx
  - mobile/src/features/coach/CoachRow.tsx
  - mobile/src/features/coach/PlanChangedCard.tsx
  - mobile/src/domain/coachNotice.ts
---

# Coach and trainee

## How it works, step by step

Picture: [`overview.svg`](diagrams/en/overview.svg) ([Polish version](diagrams/pl/overview.svg)). A coach arranges the
training plans of other people on their accounts (ADR 074). The trainee sees who the coach is and, once, what changed.

1. **Invitation.** The coach gets a code, valid 7 days and good for one person, and sends it any way they like.
2. **Consent.** The trainee enters the code, sees who invites and agrees or not. Before that nothing is shared. A person has at most one coach.
3. **Plans.** The coach opens the trainee's plans, changes one or makes a new one, and sends the whole plan at once. It lands on the trainee's account. The coach can also make another plan active and delete any plan except the active one. Next to the plans, "Postępy" shows the trainee's finished workouts and records, read only, and "Ustawienia" the trainee's training settings, which the coach can change. At an exercise the coach can leave a message for the next workout: a weight, repetitions, own words, or any of them.
4. **Message.** Each send leaves the trainee one message: what changed on which day, the new version, the new active plan. Changed settings are one more message. It waits as a small card on Start; "Akceptuj" on one device closes it everywhere.
5. **End.** Either side ends the cooperation; the access is gone at once, messages not used yet go away and the plans stay with the trainee.

The rest of this section is the technical description.

## Purpose

`CoachLink` is an invitation (`PENDING`) or a cooperation (`ACTIVE`, then `ENDED`); `CoachPlanNotice` is one message about a plan, `CoachSettingsNotice` one about settings.
Tests: [`e2e/coach.postman_collection.json`](e2e/coach.postman_collection.json). Contract:
`backend/src/modules/coach/API.md` and `docs/api/openapi.yaml`.

## Rules

- **Access.** Every coach request needs an `ACTIVE` link, otherwise 403 `Ta osoba nie jest Twoim podopiecznym`. The coach never gets the e-mail, phone, machines, notes or a running workout; body weight and gyms only with the consent below.
- **Code.** Unknown, used and expired answer the same 404 `Kod jest nieprawidłowy lub wygasł`; the own code 400 `To Twój własny kod. Wyślij go podopiecznemu`; a person with a coach 409 `Masz już trenera. Najpierw zakończ współpracę`. 20 tries per 15 minutes.
- **Send.** All or nothing. Changed exercises, their order or the set of days move every day to one new version; names, day order, extra days, alternatives and supersets do not. Removed days keep their workouts, which only lose the link to the plan.
- **Refusals of a send:** 409 `Plan zmienił się w trakcie edycji` (the trainee changed the plan after the coach loaded it), 400 `Nic się nie zmieniło`, 400 `Ta osoba ma już plan o tej nazwie`, 400 `Plan zawiera ćwiczenia, których ta osoba nie ma` (only shared exercises and the trainee's own).
- **Admin (ADR 108).** The admin panel uses the same code without a link, for any person, at `/api/admin/users/:userId/*`; the message is signed "Administrator GymGate" and each change is an entry in `admin_log`.
- **Settings (ADR 174).** `GET` and `PATCH /clients/:clientId/settings`: hints, training settings, the weekly goal and, under an exercise in "Postępy", its range, number of sets, hints and reps or time. The same opens from "3 × 6-8" on a row of the trainee's plan: it is a setting of the exercise, not part of the plan, so it does not wait for "Wyślij podopiecznemu". Every choice is saved at once and sends only itself; a failed one goes back to what the trainee has. An exercise the trainee does not have is refused: 400 `Ta osoba nie ma takiego ćwiczenia`. The trainee gets one card "Trener zmienił ustawienia": a later change joins the unread one, and a setting put back leaves it. They can change everything back. An admin does the same at `/api/admin/users/:userId/settings` without a card, only with an entry in `admin_log`.
- **Message at an exercise (ADR 177).** `GET /clients/:clientId/tips`, `PUT /clients/:clientId/tips/:exerciseId`; in "Postępy", on an exercise, the button "Dodaj sugestię podopiecznemu": weight, repetitions, an optional note. One message per exercise; what waits stands in place of the button, where the coach changes it or takes it back with "Usuń sugestię". During the trainee's next workout with the exercise the suggestion looks like the assistant's own ("Spróbuj +2,5 kg"), also with hints off, and takes its place; the note shows as "Uwaga od trenera". It holds for every set of that workout and is used up by the first finished workout, started after it was sent, with a working set of the exercise. Clients tell this from the workouts, so it works offline. An exercise done for time has only the words. An exercise the trainee does not have is 400 `Ta osoba nie ma takiego ćwiczenia`. An admin does not have it.
- **Weight and gym (ADR 175).** They need a consent of their own, `sharesWeightAndGym`: given by accepting an invitation whose question names them, or with the trainee's switch "Trener widzi wagę i siłownię" in Settings, which also takes it back. Links made before and accepts from older apps are without it. With it the coach's "Ustawienia" also have the weight log (add today's, correct or delete a day) and the default gym, picked from the gyms the trainee sees. Without it a change is 403 `Ta osoba nie udostępnia wagi i siłowni`. An admin has the default gym, never the weight.
- **Active plan.** Deleting it is refused: 409 `To aktywny plan. Najpierw ustaw tej osobie inny`.
- **Late offline changes.** A trainee's offline change of the plan, its version, its deletion or the active plan made before the send answers `superseded`; a day added or copied to that plan is `rejected` (`conflict`); a later change applies. After a `superseded` deletion the server sends the plan's workouts to the phone again, because the phone has already cleared their link to the plan. An offline choice of an active plan that no longer exists also answers `superseded`.
- **Coach's side (PWA and app, online).** Settings → "Zostań trenerem", then "Podopieczni" in the menu (shown to somebody with a trainee or a valid invitation; the device remembers it until logout, so the item is there from the start). The invitation link always opens the PWA; the app shares it with the system sheet. Changes gather in a draft kept on that device (browser or phone, not shared between them) per coach, trainee and plan (`gymgate_coach_draft:*`), also over a logout; "Wyślij podopiecznemu" shows the same summary the trainee will read. After a 409 the coach loads the present plan or sends the own version on top of it; after a 404 (the trainee deleted the plan) the draft goes as a new plan or is deleted. Drafts of people who are no longer trainees go away with the next look at the list, all of them with the account. A refused or failed send keeps the draft.
- **Progress (PWA and app, online, read only but for the settings of an exercise).** `GET /clients/:clientId/workouts` returns all completed workouts with sets. "Postępy" shows workouts per week (8 weeks), muscles, exercises with records, the history, and per exercise the chart and sessions (period, measure and order behind the one button "Filtruj"), with the same calculations as the user's own statistics. The progress never uses them: without the body weight a bodyweight exercise has reps and added load and no estimated 1RM; without gyms, results from different machines are together. The exercise screen says so.
- **Trainee's side (PWA and app).** Settings → "Trener": the code, the consent question, "Zakończ współpracę". The PWA also opens the question from a link `/#trener=<code>` after login (the code waits in the tab's sessionStorage until the question is closed); the app takes only the typed code. "Twój plan się zmienił" is a card on Start (ADR 079): "Zobacz zmiany" lists all unread messages, newest first, with the former name of a renamed plan; "Akceptuj" marks them read. The plan is already changed: accepting means "seen", and there is no refusing. The PWA asks for messages when it opens or comes back to the front, the app after a sync. During a workout there is no card. No window opens and nothing comes to the phone.
- **Running workout.** The device keeps the plan day the workout started with and takes hints, swaps, pairs, skips and progress from it until the workout ends (PWA: `gymgate_start_plan` in localStorage; app: `workouts.start_plan`). The user's own edit of the plan refreshes it; a workout continued on another device follows the live plan.

## Not covered by the collection

- An expired code (needs the real clock), the rate limit and late offline changes: covered by `coach.itest.ts`.

<!-- PL -->

# Trener i podopieczny

## Jak to działa, krok po kroku

Obrazek: [`overview.svg`](diagrams/pl/overview.svg) (po angielsku: [wersja angielska](diagrams/en/overview.svg)). Trener układa plany
treningowe innym osobom na ich kontach (ADR 074). Podopieczny widzi, kto jest trenerem, i jeden raz, co się zmieniło.

1. **Zaproszenie.** Trener dostaje kod, ważny 7 dni i dla jednej osoby, i wysyła go, jak chce.
2. **Zgoda.** Podopieczny wpisuje kod, widzi, kto zaprasza, i zgadza się albo nie. Wcześniej nic nie jest udostępnione. Jedna osoba ma najwyżej jednego trenera.
3. **Plany.** Trener otwiera plany podopiecznego, zmienia któryś albo tworzy nowy i wysyła cały plan naraz. Plan trafia na konto podopiecznego. Trener może też ustawić inny plan jako aktywny i usunąć każdy plan oprócz aktywnego. Obok planów „Postępy” pokazują zakończone treningi i rekordy podopiecznego, tylko do odczytu, a „Ustawienia” jego ustawienia treningu, które trener może zmienić. Przy ćwiczeniu trener może zostawić wiadomość na następny trening: ciężar, powtórzenia, własne słowa albo dowolne z nich.
4. **Wiadomość.** Każda wysyłka zostawia podopiecznemu jedną wiadomość: co zmieniło się w którym dniu, nową wersję, nowy aktywny plan. Zmienione ustawienia to osobna wiadomość. Czeka jako mała karta na Starcie; „Akceptuj” na jednym urządzeniu zamyka ją wszędzie.
5. **Koniec.** Każda strona może zakończyć współpracę; dostęp i niewykorzystane wiadomości znikają od razu, a plany zostają u podopiecznego.

Reszta tej części to opis techniczny.

## Cel

`CoachLink` to zaproszenie (`PENDING`) albo współpraca (`ACTIVE`, potem `ENDED`); `CoachPlanNotice` to jedna wiadomość o planie, a `CoachSettingsNotice` o ustawieniach.
Testy: [`e2e/coach.postman_collection.json`](e2e/coach.postman_collection.json). Kontrakt:
`backend/src/modules/coach/API.md` i `docs/api/openapi.yaml`.

## Reguły

- **Dostęp.** Każde żądanie trenera wymaga powiązania `ACTIVE`, inaczej 403 `Ta osoba nie jest Twoim podopiecznym`. Trener nigdy nie dostaje e-maila, telefonu, maszyn, notatek ani trwającego treningu; wagę ciała i siłownie tylko za zgodą opisaną niżej.
- **Kod.** Nieznany, użyty i wygasły dają to samo 404 `Kod jest nieprawidłowy lub wygasł`; własny kod 400 `To Twój własny kod. Wyślij go podopiecznemu`; osoba z trenerem 409 `Masz już trenera. Najpierw zakończ współpracę`. 20 prób na 15 minut.
- **Wysyłka.** Wszystko albo nic. Zmiana ćwiczeń, ich kolejności albo zestawu dni przenosi każdy dzień na jedną nową wersję; nazwy, kolejność dni, dni dodatkowe, alternatywy i superserie nie. Treningi usuniętych dni zostają i tracą tylko powiązanie z planem.
- **Odmowy wysyłki:** 409 `Plan zmienił się w trakcie edycji` (podopieczny zmienił plan po wczytaniu przez trenera), 400 `Nic się nie zmieniło`, 400 `Ta osoba ma już plan o tej nazwie`, 400 `Plan zawiera ćwiczenia, których ta osoba nie ma` (tylko ćwiczenia wspólne i własne podopiecznego).
- **Admin (ADR 108).** Panel admina używa tego samego kodu bez powiązania, dla każdej osoby, pod `/api/admin/users/:userId/*`; wiadomość ma podpis „Administrator GymGate”, a każda zmiana to wpis w `admin_log`.
- **Ustawienia (ADR 174).** `GET` i `PATCH /clients/:clientId/settings`: podpowiedzi, ustawienia treningu, cel tygodniowy, a pod ćwiczeniem w „Postępach” jego zakres, liczba serii, podpowiedzi i powtórzenia albo czas. To samo otwiera „3 × 6-8” przy ćwiczeniu w planie podopiecznego: to ustawienie ćwiczenia, nie część planu, więc nie czeka na „Wyślij podopiecznemu”. Każdy wybór zapisuje się od razu i wysyła tylko siebie; nieudany wraca do tego, co ma podopieczny. Ćwiczenie, którego podopieczny nie ma, jest odrzucane: 400 `Ta osoba nie ma takiego ćwiczenia`. Podopieczny dostaje jedną kartę „Trener zmienił ustawienia”: późniejsza zmiana dołącza do nieprzeczytanej, a cofnięte ustawienie z niej znika. Wszystko może zmienić z powrotem. Admin robi to samo pod `/api/admin/users/:userId/settings` bez karty, tylko z wpisem w `admin_log`.
- **Wiadomość przy ćwiczeniu (ADR 177).** `GET /clients/:clientId/tips`, `PUT /clients/:clientId/tips/:exerciseId`; w „Postępach”, na ćwiczeniu, przycisk „Dodaj sugestię podopiecznemu”: ciężar, powtórzenia, notatka, jeśli trener chce. Jedna wiadomość na ćwiczenie; to, co czeka, stoi w miejscu przycisku, tam trener to zmienia albo zabiera przez „Usuń sugestię”. Na następnym treningu podopiecznego z tym ćwiczeniem sugestia wygląda jak podpowiedź asystenta („Spróbuj +2,5 kg”), także przy wyłączonych podpowiedziach, i ją zastępuje; notatkę widać jako „Uwaga od trenera”. Obowiązuje we wszystkich seriach tego treningu, a wykorzystuje ją pierwszy zakończony trening, zaczęty po wysłaniu, z serią roboczą tego ćwiczenia. Klienty poznają to po treningach, więc działa offline. Ćwiczenie na czas ma tylko słowa. Ćwiczenie, którego podopieczny nie ma, to 400 `Ta osoba nie ma takiego ćwiczenia`. Admin tego nie ma.
- **Waga i siłownia (ADR 175).** Wymagają osobnej zgody, `sharesWeightAndGym`: daje ją przyjęcie zaproszenia, którego pytanie je wymienia, albo przełącznik podopiecznego „Trener widzi wagę i siłownię” w Ustawieniach, którym też się ją cofa. Wcześniejsze współprace i przyjęcia ze starszych aplikacji jej nie mają. Ze zgodą „Ustawienia” u trenera mają też dziennik wagi (dodanie dzisiejszej, poprawienie albo usunięcie dnia) i domyślną siłownię, wybieraną z tych, które widzi podopieczny. Bez niej zmiana to 403 `Ta osoba nie udostępnia wagi i siłowni`. Admin ma domyślną siłownię, nigdy wagę.
- **Aktywny plan.** Nie można go usunąć: 409 `To aktywny plan. Najpierw ustaw tej osobie inny`.
- **Spóźnione zmiany offline.** Zmiana planu, jego wersji, usunięcie albo wybór aktywnego planu zrobione offline przez podopiecznego przed wysyłką dają `superseded`; dzień dodany albo skopiowany do tego planu jest odrzucany (`rejected`, `conflict`); późniejsze zmiany działają. Po usunięciu z odpowiedzią `superseded` serwer wysyła telefonowi treningi tego planu jeszcze raz, bo telefon zdążył już skasować ich powiązanie z planem. Wybrany offline aktywny plan, którego już nie ma, też daje `superseded`.
- **Strona trenera (PWA i aplikacja, online).** Ustawienia → „Zostań trenerem”, potem „Podopieczni” w menu (widzi je ktoś, kto ma podopiecznego albo ważne zaproszenie; urządzenie pamięta to do wylogowania, więc pozycja jest od razu). Link z zaproszeniem zawsze otwiera PWA; aplikacja wysyła go systemowym udostępnianiem. Zmiany zbierają się w szkicu na tym urządzeniu (przeglądarka albo telefon, nie przechodzą między nimi), osobno dla trenera, podopiecznego i planu (`gymgate_coach_draft:*`), także po wylogowaniu; „Wyślij podopiecznemu” pokazuje to samo podsumowanie, które przeczyta podopieczny. Po 409 trener wczytuje aktualny plan albo wysyła na niego swoją wersję; po 404 (podopieczny usunął plan) szkic idzie jako nowy plan albo jest usuwany. Szkice osób, które nie są już podopiecznymi, znikają przy następnym wejściu na listę, a wszystkie razem z kontem. Odrzucona lub nieudana wysyłka zostawia szkic.
- **Postępy (PWA i aplikacja, online, do odczytu poza ustawieniami ćwiczenia).** `GET /clients/:clientId/workouts` zwraca wszystkie zakończone treningi z seriami. „Postępy” pokazują treningi w tygodniu (8 tygodni), mięśnie, ćwiczenia z rekordami, historię, a po wejściu w ćwiczenie wykres i sesje (okres, miara i kolejność za jednym przyciskiem „Filtruj”); obliczenia są te same co we własnych statystykach. Postępy nigdy z nich nie korzystają: bez wagi ciała ćwiczenie z ciężarem własnym ma powtórzenia i dołożony ciężar, bez szacowanego 1RM; bez siłowni wyniki z różnych maszyn są razem. Ekran ćwiczenia o tym mówi.
- **Strona podopiecznego (PWA i aplikacja).** Ustawienia → „Trener”: kod, pytanie o zgodę, „Zakończ współpracę”. PWA otwiera pytanie także z linku `/#trener=<code>` po zalogowaniu (kod czeka w sessionStorage karty do zamknięcia pytania); aplikacja przyjmuje tylko wpisany kod. „Twój plan się zmienił” to karta na Starcie (ADR 079): „Zobacz zmiany” rozwija wszystkie nieprzeczytane wiadomości, od najnowszej, z poprzednią nazwą planu, gdy się zmieniła; „Akceptuj” oznacza je jako przeczytane. Plan jest już zmieniony: akceptacja znaczy „widziałem”, odrzucić się nie da. PWA pyta o wiadomości po otwarciu i po powrocie na wierzch, aplikacja po synchronizacji. W trakcie treningu karty nie ma. Żadne okno się nie otwiera i nic nie przychodzi na telefon.
- **Trwający trening.** Urządzenie pamięta dzień planu, z którym trening się zaczął, i bierze z niego podpowiedzi, zamiany, pary, pominięcia i postęp do końca treningu (PWA: `gymgate_start_plan` w localStorage; aplikacja: `workouts.start_plan`). Własna edycja planu go odświeża; trening kontynuowany na innym urządzeniu idzie za bieżącym planem.

## Czego kolekcja nie obejmuje

- Wygasły kod (wymaga prawdziwego zegara), limit prób i spóźnione zmiany offline: pokrywa je `coach.itest.ts`.
