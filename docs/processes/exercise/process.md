---
id: exercise
diagrams:
  - overview
collection: exercise.postman_collection.json
code:
  - backend/src/modules/exercise/exercise.routes.ts
  - backend/src/modules/exercise/exercise.controller.ts
  - backend/src/modules/exercise/exercise.service.ts
  - backend/src/modules/exercise/exercise.repository.ts
  - backend/src/modules/exercise/exercise.schema.ts
  - backend/src/common/photoOrder.ts
  - backend/src/modules/sync/sync.schema.ts
  - backend/src/modules/sync/sync.service.ts
  - backend/src/modules/sync/sync.pull.repository.ts
  - frontend/src/contexts/data/useExerciseActions.ts
  - frontend/src/features/exercises/components/ExercisesScreen.tsx
  - frontend/src/features/exercises/components/ExerciseList.tsx
  - frontend/src/features/exercises/components/AddExerciseScreen.tsx
  - frontend/src/features/exercises/components/EditExerciseScreen.tsx
  - frontend/src/features/exercises/components/ExerciseMuscleFields.tsx
  - frontend/src/features/exercises/components/MusclePickerModal.tsx
- frontend/src/features/stats/components/StatsExerciseDetailScreen.tsx
  - frontend/src/features/exercises/musclePick.ts
  - frontend/src/features/exercises/components/ExercisePhotoButton.tsx
  - mobile/src/db/repositories/exercises.ts
  - mobile/src/domain/validation.ts
  - mobile/src/features/exercises/ExercisesScreen.tsx
  - mobile/src/features/exercises/ExerciseList.tsx
  - mobile/src/features/exercises/ExerciseFormScreen.tsx
  - mobile/src/features/exercises/ExerciseMusclesFields.tsx
  - mobile/src/features/exercises/MusclePickerModal.tsx
- mobile/src/features/stats/StatsExerciseScreen.tsx
  - mobile/src/features/workouts/ExercisePhotoButton.tsx
---

# Exercise catalogue

## How it works, step by step

Picture: [`overview.svg`](diagrams/en/overview.svg) (Polish: [`pl`](diagrams/pl/overview.svg)).
The catalogue is the list of exercises a user can put into a workout or a plan. It holds two
kinds: **global** exercises, which come with GymGate and everyone sees, and the user's **own**
exercises, which only their author sees.

1. **Browsing.** The user opens the catalogue and sees the global exercises and their own,
   the last used ones
   (up to 8) on top, then the rest with the most often done first (#505). They search by name, by another name of the exercise ("rdl", "ohp", English and former names; `exerciseAliases.ts`, #497), muscle or body part and filter by
   muscles: the "Partia" filter shows the body parts as chips; a tap on a part opens its detailed
   muscles (one part at a time) with "Wszystkie mięśnie: <part>" picking the whole part, and a part with
   one muscle toggles it directly (ADR 029, ADR 034); search and
   filter list the exercises with a picked muscle as a main one first, then those where it is
   secondary, each part with the most often done first, then A-Z (fixture `shared/parity/exerciseSearch.json`); the
   catalogue screen can also show only their own. While a search or a filter is on, "Ostatnio używane" is hidden. The "Wykonywane" chip shows only the exercises the user has done, last done first.
   The catalogue shows one line per exercise (ADR 078): the photo, the name, the main body parts and the equipment, and on the right the last result with the record ("to Twój rekord" when they are the same; fixture `shared/parity/exerciseResult.json`). The picker's cards show the equipment badge under the name and the main body parts only. In the PWA the list comes from the server; the app keeps the
   catalogue on the phone (downloaded with the sync) and browses it without a network.
   A tap on an exercise in the catalogue opens the exercise screen (the same one as from
   Statystyki): a top card with the photo, the name, the equipment badge, roughly how long it takes with the planned sets ("ok. 9 min · 3 serie", ADR 126), the kind and the rep
   range (default by equipment, ADR 030, or the common one from "Zasady podpowiedzi", ADR 072, or the user's own, marked "Własny zakres"; "Zmień", where the user also picks repetitions or time, ADR 128), the
   main ("Główne") and secondary ("Pomocnicze") muscles and the description; below it tabs swiped
   sideways: "Osiągnięcia" (the tiles), "Trend" (trend and chart), "Historia" (last sessions),
   counted from the workouts on the device, so they show offline too (never done shows
   "Brak treningów z tym ćwiczeniem."), and "Wersje": "Inne wersje" (the same movement on other
   equipment, ADR 029) and "Alternatywy" (other exercises for the same main muscles, ADR 030).
   A machine-type exercise (machine, plate-loaded, cable) with a session at a gym also gets "Maszyny" (ADR 165): its
   machines by gym, each with the photo, the name, the last result, the number of sessions and, on 2+ machines, what a
   weight means there ("40 kg na <usual> to tutaj ok. <x> kg"); a tap opens the machine to name it, add a photo or say what
   else is done on it. The "Trend" chart is then converted to the usual machine, and sessions on a machine without a ratio
   yet are shown unconverted as hollow dots off the line, with a note (ADR 037). "kg | lb" beside the chart
   shows every weight on the screen in that unit (ADR 086).
   Under the tiles, "Na siłowniach" (#351) lists each gym where the exercise was done (and each named machine, e.g.
   "Wyciąg 1", for a machine-type exercise) with the last set and the best set, also with a single gym. With sessions at
   2+ gyms, a narrow gym dropdown (#304, ADR 040; compact since #381, styled as the tab strip since #400) sits in the
   row of the section tabs: a gym narrows the tiles, the chart and
   the history to the sessions there (the gym of a session is its machine's gym, else the workout's, else the default
   gym); "Wszystkie" keeps everything, converted as above. "Moje maszyny" at the bottom of the Statystyki screen lists every machine by gym or by exercise (ADR 165). A machine without a photo can take the name and photo of a ready one an admin shared (`GET /api/gym-machines/shared`, ADR 167); its brand is optional and finds the same maker's machines at other gyms (ADR 169). A quiet row "Ciężary na siłowniach" at the bottom of the
   Statystyki screen (#335; moved there from the catalogue in #401) opens a screen where the user picks a gym and sees the exercises done there, each with its last
   and best set (one row per machine for machine-type exercises); it reads the workouts on the device, so it works offline.
   A bodyweight exercise counts its 1RM from the logged body weight of each workout's date plus the added
   load; without a log it shows "brak" and "Dodaj wagę ciała, żeby liczyć 1RM", with an old entry "1RM liczone
   z wagi sprzed N dni"; its "Rekord" is the heaviest added load, more reps on a tie ("+10 kg × 8", "12 powt.") (ADR 039).
2. **Picking.** If the exercise is there, the user picks it into a workout or a plan (those are
   the workout and plan processes).
3. **Adding.** If it is missing, the user adds their own: a name, at least one main muscle ("Główne mięśnie")
   and the equipment if they want. Under "Więcej" wait any secondary muscles ("Pomocnicze mięśnie"), the kind
   ("Wielostawowe", "Izolowane" or "Automatycznie", ADR 030) and a description. Muscles are picked under their body part (ADR 017, ADR 029, ADR 034). Only an administrator can add a global
   exercise.
4. **Editing.** "Edytuj" on the exercise screen (shown to the author, and to an administrator) opens
   the form. The author can change the name, the equipment, the kind, the muscles (and which are main) and
   the description of their own exercise. A global exercise is only browsed; an administrator changes it.
5. **Deleting.** At the bottom of the edit form, "Usuń ćwiczenie" deletes it after a confirmation
   (the catalogue cards have no edit or delete buttons). It disappears
   with everything that uses it: its entries in workouts (with their sets), in plans, its
   statistics and its pending note. The confirmation in both clients says how many workouts and
   plans on the device it takes with it. When the server refuses, the PWA shows the server's text
   and returns to the tab the exercise was opened from only after a successful delete.
6. **Photos.** Some exercises have photos of the movement (start, middle, end). A photo button
   on the exercise shows them in that order; on a workout's exercise card it is a labelled
   "Pokaż zdjęcie" button under the muscle groups. Users do not add photos in either client.
   They stand one under another; in the PWA from 768 px of width they stand side by side.
   Photos of the exercises in the active plan, in favourite plans and in the active workout are downloaded ahead
   of time, so they also show offline (#143).

The app does steps 3–5 on the phone at once, offline too; the change reaches the server at the
next sync, and the other client sees it on its next load.

The rest of this section is the technical description.

## Purpose

An `Exercise` row with `creatorUserId` `null` or `"1"` (the built-in user of the seed) is
global; any other value is the id of the author, and the exercise is private to them. This
process is how a user reads the catalogue and how an own exercise is created, changed and
deleted, through the PWA's REST calls and the app's sync operations, and every refusal on the
way.

Diagram: `overview` — its source is `diagrams/overview.diagram.toml`, the built `.bpmn` and
`.svg` are in `diagrams/pl/` and `diagrams/en/` (see `../README.md`). Tests:
[`e2e/exercise.postman_collection.json`](e2e/exercise.postman_collection.json).

## Actors

| Lane | Who | How |
|---|---|---|
| User (PWA) | any logged-in user; an administrator has more rights, see the rules | REST: `GET /api/exercises`, `POST /api/exercises`, `PATCH /api/exercises/{id}`, `DELETE /api/exercises/{id}` |
| User (app) | the same accounts | reads with `GET /api/sync/pull`, writes with `POST /api/sync/push` and the operations `exercise.create`, `exercise.update`, `exercise.delete` |

There is no automatic step of the system in this process: the sync log and the cascades of a
deletion are done by the database itself (see side effects).

## Triggers

- The PWA loads the whole catalogue with `GET /api/exercises` at start and filters it in the
  browser; the filters of the endpoint (`muscleGroup`, `name`) are not used by either client.
- The app gets the catalogue in the first page of a snapshot pull and its changes in every
  incremental pull, and filters it locally.
- `GET /api/exercises/{id}` exists, but neither client calls it; it is not in the diagram.
- The PWA writes at once when online; offline it keeps the change in its queue and sends the
  same REST call later. The app writes to its local database and outbox and pushes later.

## Rules

### Who sees and who changes what

| Exercise | Sees it | Changes and deletes it |
|---|---|---|
| global (`creatorUserId` `null` or `"1"`) | everyone | an administrator only |
| own | its author (and an administrator) | its author or an administrator |

`GET /api/exercises` lists the global exercises and the caller's own, newest first, with
`count`; an administrator also gets only these, not other users' private ones.
`GET /api/exercises/{id}` answers another user's private exercise with 404 `Nie znaleziono ćwiczenia`, as if
it did not exist; for an administrator it answers any exercise. The `creator` of an exercise
carries the id and the name only, never the e-mail or the password hash.

### Refusals of the REST endpoints (PWA)

| HTTP | Error | When |
|---|---|---|
| 401 | `Brak tokenu autoryzacji` | no token |
| 400 | `Nieprawidłowe dane` (with `details`) | `name` empty or longer than 200 characters, `muscleGroups` empty or with an unknown group, an id that is not a UUID, an unknown `muscleGroup` filter |
| 403 | `Brak uprawnień do tworzenia globalnych ćwiczeń` | `isGlobal: true` from a user who is not an administrator |
| 404 | `Nie znaleziono ćwiczenia` | the id does not exist (also for `PATCH` and `DELETE`), or `GET` of another user's private exercise |
| 403 | `Możesz edytować tylko własne ćwiczenia` | `PATCH` of a global or another user's exercise |
| 403 | `Możesz usuwać tylko własne ćwiczenia` | `DELETE` of a global or another user's exercise |
| 409 | `Tego ćwiczenia używają treningi lub plany innych osób, więc nie można go usunąć` | `DELETE` (administrator included) of an exercise that another user's workout or plan uses |

Unknown body fields are dropped. `PATCH` changes only the fields it is given.

### The app's operations

Every operation gets its own result in the push response; a refusal does not stop the others,
and the same `opId` sent again gets the stored answer (`applied` comes back as `duplicate`).

| Operation | Result |
|---|---|
| `exercise.create` | `applied`; the same `id` already existing and owned by the user is `applied` again (idempotent); someone else's `id` → `rejected` `forbidden`; `isGlobal` from a non-administrator → `rejected` `forbidden` with `Brak uprawnień do tworzenia globalnych ćwiczeń`; bad fields → `rejected` `validation` |
| `exercise.update` | missing → `rejected` `not_found` (`Nie znaleziono ćwiczenia`); global or someone else's → `rejected` `forbidden` (`Możesz edytować tylko własne ćwiczenia`) with the current state; `at` older than the record's last change → `superseded` with the current state; otherwise `applied` |
| `exercise.delete` | missing → `applied` (already gone); global or someone else's → `rejected` `forbidden` (`Możesz usuwać tylko własne ćwiczenia`); used by another user's workout or plan → `rejected` `conflict`; otherwise `applied`, with the same cascade as `DELETE` |

The app checks the same rules on the phone before it writes (`mobile/src/domain/validation.ts`,
`mobile/src/db/repositories/exercises.ts`), with Polish messages of its own; the server's check
is the one that counts.

### Photos

Photos are `ExercisePhoto` rows with a `photoStage` (`START`, `MIDDLE`, `END`); every read
returns them in that order (`backend/src/common/photoOrder.ts`). The files are served from
`/uploads/`. The owner adds photos to the global exercises directly in the database with a
script, outside both clients. `POST /api/exercises` also accepts `photos`, from any user, but
neither client sends them (see open questions).

Offline copies (#143): the app downloads the photos of the active plan's, the favourite plans' and the active
workout's exercises into expo-image's disk cache after each sync
(`mobile/src/features/workouts/photoPrefetch.ts`); the PWA puts them into the `exercise-photos`
Cache Storage that its service worker serves images from first
(`frontend/src/utils/photoPrefetch.ts`, `vite.config.ts`). Which URLs: the shared fixture
`shared/parity/photoCache.json`.

## Side effects

- **Sync log:** a trigger on the exercise table and on the photo table writes a change to
  `sync_changes` for every insert, update and delete — for everyone when the exercise is
  global, only for its author otherwise. The PWA's REST writes and the app's push reach the
  log the same way, so the app learns about a change made in the PWA on its next pull, and a
  deleted exercise comes to it in `deletes`.
- **Deletion cascades** in the database: workout items with their sets, plan items, the user
  statistics of the exercise and pending notes go with it.

## What the e2e tests do not cover

- **The administrator's rights** (global exercises, other users' exercises): the e2e stack has
  no administrator, and no API makes one. The rules are in the tables above.
- **Offline work**: the PWA's queue and the app's outbox are client code; the tests send the
  same requests the clients send when they are online again.
- **Photo files**: the tests check the order of photo rows, not the files under `/uploads/`.

## Open questions

- `POST /api/exercises` takes `photos` with any URL from any user, though no client sends
  them and only the owner adds photos. Is that intended? Not changed here.
- A `PATCH` or `DELETE` of another user's private exercise answers 403, while a `GET` of it
  answers 404: the first two reveal that the id exists.

## ADRs

[006](../../adr/006-two-clients-one-backend.md) (two clients on one backend),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (this folder),
[040](../../adr/040-results-per-gym-filter.md) (gym filter and results per gym).

<!-- PL -->

# Katalog ćwiczeń

## Jak to działa, krok po kroku

Obraz: [`overview.svg`](diagrams/en/overview.svg) (po polsku: [`pl`](diagrams/pl/overview.svg)).
Katalog to lista ćwiczeń, które użytkownik może wstawić do treningu albo planu. Ma dwa
rodzaje: ćwiczenia **globalne**, które przychodzą z GymGate i widzi je każdy, oraz **własne**
ćwiczenia użytkownika, które widzi tylko ich autor.

1. **Przeglądanie.** Użytkownik otwiera katalog i widzi ćwiczenia globalne i swoje, na górze
   ostatnio używane (do 8), potem reszta od najczęściej robionych (#505). Szuka po nazwie, po innej nazwie ćwiczenia („rdl”, „ohp”, nazwy angielskie i dawne; `exerciseAliases.ts`, #497), mięśniu albo partii i filtruje po
   mięśniach: filtr „Partia” pokazuje partie jako chipy; dotknięcie partii otwiera jej szczegółowe
   mięśnie (jedna partia naraz), „Wszystkie mięśnie: <partia>” zaznacza całą partię, a partia z jednym
   mięśniem przełącza go od razu (ADR 029, ADR 034); wyszukiwanie i filtr pokazują najpierw ćwiczenia,
   w których wybrany mięsień jest główny, potem te, w których jest dodatkowy, w każdej części od najczęściej robionych, potem od A do Z (fixture `shared/parity/exerciseSearch.json`);
   ekran katalogu może też pokazać tylko jego własne. Przy wyszukiwaniu albo filtrze „Ostatnio używane” są ukryte. Chip „Wykonywane” pokazuje tylko ćwiczenia, które użytkownik wykonał, od ostatnio wykonanego.
   Katalog pokazuje jeden wiersz na ćwiczenie (ADR 078): zdjęcie, nazwę, główne partie i sprzęt, a po prawej ostatni wynik z rekordem („to Twój rekord”, gdy to ta sama wartość; fixture `shared/parity/exerciseResult.json`). Karty przy wyborze ćwiczenia pokazują plakietkę sprzętu pod nazwą i tylko główne partie. W PWA lista przychodzi z serwera; aplikacja trzyma katalog
   na telefonie (pobrany synchronizacją) i przegląda go bez sieci.
   Dotknięcie ćwiczenia w katalogu otwiera ekran ćwiczenia (ten sam co ze Statystyk): górną kartę
   ze zdjęciem, nazwą, plakietką sprzętu, szacowanym czasem przy zaplanowanych seriach („ok. 9 min · 3 serie”, ADR 126), rodzajem i zakresem powtórzeń (domyślny według sprzętu, ADR 030, albo wspólny z „Ustawień sugestii”, ADR 072,
   albo własny użytkownika, oznaczony „Własny zakres”; „Zmień”, gdzie użytkownik wybiera też powtórzenia albo czas, ADR 128), mięśniami głównymi („Główne”) i
   pomocniczymi („Pomocnicze”) oraz opisem; pod nią zakładki przesuwane w bok: „Osiągnięcia” (kafelki),
   „Trend” (trend i wykres), „Historia” (ostatnie sesje), liczone z treningów na urządzeniu, więc działają
   też bez sieci (nierobione pokazuje „Brak treningów z tym ćwiczeniem.”), oraz „Wersje”: „Inne wersje”
   (ten sam ruch na innym sprzęcie, ADR 029) i „Alternatywy” (inne ćwiczenia na te same mięśnie główne, ADR 030).
   Ćwiczenie maszynowe (maszyna, maszyna na talerze, wyciąg) z treningiem na siłowni ma też „Maszyny” (ADR 165): swoje
   maszyny według siłowni, każda ze zdjęciem, nazwą, ostatnim wynikiem, liczbą treningów i, przy 2+ maszynach, z tym, ile
   znaczy tam ciężar („40 kg na <zwykła> to tutaj ok. <x> kg”); dotknięcie otwiera maszynę, żeby ją nazwać, dodać zdjęcie
   albo wskazać, co jeszcze się na niej robi. Wykres „Trend” jest wtedy przeliczony na zwykłą maszynę, a treningi na maszynie
   bez znanego jeszcze przełożenia są pokazane bez przeliczenia jako puste kropki poza linią, z notką (ADR 037). „kg | lb” obok wykresu
   pokazuje wszystkie ciężary na ekranie w tej jednostce (ADR 086).
   Pod kafelkami „Na siłowniach” (#351) wylicza każdą siłownię, na której robiono ćwiczenie (i każdą nazwaną maszynę,
   np. „Wyciąg 1”, przy ćwiczeniu maszynowym), z ostatnią i najlepszą serią, także przy jednej siłowni. Przy treningach
   na 2+ siłowniach w rzędzie zakładek sekcji jest wąska lista wyboru siłowni (#304, ADR 040; zwarta od #381, w stylu
   paska zakładek od #400): siłownia zawęża kafelki,
   wykres i historię do treningów tam (siłownia treningu to siłownia maszyny, inaczej siłownia treningu, inaczej
   domyślna); „Wszystkie” zostawia wszystko, przeliczone jak wyżej. Cichy wiersz „Ciężary na siłowniach” na dole ekranu
   Statystyki (#335; przeniesiony tam z katalogu w #401) otwiera ekran, na którym wybiera się siłownię i widzi ćwiczenia tam robione, każde z ostatnią i najlepszą serią (przy
   ćwiczeniach maszynowych wiersz na maszynę); czyta treningi z urządzenia, więc działa offline. „Moje maszyny” na dole
   Statystyk pokazują wszystkie maszyny według siłowni albo ćwiczenia (ADR 165). Maszyna bez zdjęcia może wziąć nazwę i
   zdjęcie gotowej, udostępnionej przez administratora (`GET /api/gym-machines/shared`, ADR 167); marka jest nieobowiązkowa i znajduje maszyny tego producenta na innych siłowniach (ADR 169).
   Ćwiczenie z masą ciała liczy 1RM z wpisanej wagi ciała z dnia każdego treningu plus obciążenia;
   bez dziennika pokazuje „brak” i „Dodaj wagę ciała, żeby liczyć 1RM”, przy starym wpisie „1RM liczone
   z wagi sprzed N dni”; jego „Rekord” to największe obciążenie, przy remisie więcej powtórzeń („+10 kg × 8”, „12 powt.”) (ADR 039).
2. **Wybór.** Jeśli ćwiczenie jest, użytkownik wybiera je do treningu albo planu (to procesy
   treningu i planów).
3. **Dodanie.** Jeśli go brakuje, użytkownik dodaje własne: nazwę, co najmniej jeden mięsień główny („Główne mięśnie”)
   i sprzęt, jeśli chce. Pod „Więcej” czekają mięśnie pomocnicze („Pomocnicze mięśnie”), rodzaj
   („Wielostawowe”, „Izolowane” albo „Automatycznie”, ADR 030) i opis. Mięśnie wybiera się pod ich partią (ADR 017, ADR 029, ADR 034). Ćwiczenie globalne może dodać tylko administrator.
4. **Poprawka.** „Edytuj” na ekranie ćwiczenia (widzi je autor i administrator) otwiera
   formularz. Autor może zmienić nazwę, sprzęt, rodzaj, mięśnie (i które są główne) oraz opis swojego
   ćwiczenia. Ćwiczenie
   globalne tylko się przegląda; zmienia je administrator.
5. **Usunięcie.** Na dole formularza edycji „Usuń ćwiczenie” usuwa je po potwierdzeniu
   (karty w katalogu nie mają przycisków edycji ani usuwania). Znika razem ze
   wszystkim, co go używa: z pozycjami w treningach (z ich seriami), w planach, ze
   statystykami i z notatką oczekującą. Potwierdzenie w obu klientach mówi, ile treningów i
   planów na urządzeniu zabiera ze sobą. Gdy serwer odmawia, PWA pokazuje tekst serwera i
   wraca do zakładki, z której otwarto ćwiczenie, dopiero po udanym usunięciu.
6. **Zdjęcia.** Część ćwiczeń ma zdjęcia ruchu (start, środek, koniec). Przycisk zdjęcia przy
   ćwiczeniu pokazuje je w tej kolejności; na karcie ćwiczenia w treningu to przycisk
   „Pokaż zdjęcie” z napisem, pod partiami mięśni. Użytkownicy nie dodają zdjęć w żadnym kliencie.
   Zdjęcia ćwiczeń z aktywnego planu, z ulubionych planów i z aktywnego treningu są pobierane z wyprzedzeniem,
   więc widać je także offline (#143).
   Zdjęcia stoją jedno pod drugim; w PWA od 768 px szerokości obok siebie.

Aplikacja robi kroki 3–5 od razu na telefonie, także offline; zmiana trafia na serwer przy
najbliższej synchronizacji, a drugi klient widzi ją przy następnym wczytaniu.

Reszta tej sekcji to opis techniczny.

## Cel

Wiersz `Exercise` z `creatorUserId` równym `null` albo `"1"` (wbudowany użytkownik seeda) jest
globalny; każda inna wartość to id autora, a ćwiczenie jest jego prywatne. Ten proces to
sposób, w jaki użytkownik czyta katalog i w jaki własne ćwiczenie powstaje, zmienia się i jest
usuwane, przez wywołania REST w PWA i operacje synchronizacji w aplikacji, oraz każda odmowa po
drodze.

Diagram: `overview` — jego źródło to `diagrams/overview.diagram.toml`, zbudowane `.bpmn` i
`.svg` są w `diagrams/pl/` i `diagrams/en/` (zobacz `../README.md`). Testy:
[`e2e/exercise.postman_collection.json`](e2e/exercise.postman_collection.json).

## Aktorzy

| Tor | Kto | Jak |
|---|---|---|
| Użytkownik (PWA) | każdy zalogowany użytkownik; administrator ma więcej praw, zobacz reguły | REST: `GET /api/exercises`, `POST /api/exercises`, `PATCH /api/exercises/{id}`, `DELETE /api/exercises/{id}` |
| Użytkownik (aplikacja) | te same konta | czyta przez `GET /api/sync/pull`, zapisuje przez `POST /api/sync/push` i operacje `exercise.create`, `exercise.update`, `exercise.delete` |

W tym procesie nie ma automatycznego kroku systemu: log synchronizacji i kaskady usunięcia
robi sama baza danych (zobacz skutki uboczne).

## Wyzwalacze

- PWA wczytuje cały katalog przez `GET /api/exercises` na starcie i filtruje go w
  przeglądarce; filtrów endpointu (`muscleGroup`, `name`) nie używa żaden klient.
- Aplikacja dostaje katalog w pierwszej stronie pobrania snapshotu, a jego zmiany w każdym
  pobraniu przyrostowym, i filtruje go lokalnie.
- `GET /api/exercises/{id}` istnieje, ale żaden klient go nie woła; nie ma go na diagramie.
- PWA zapisuje od razu, gdy jest online; offline trzyma zmianę w kolejce i wysyła to samo
  wywołanie REST później. Aplikacja zapisuje do lokalnej bazy i outboxa i wysyła później.

## Reguły

### Kto co widzi i kto co zmienia

| Ćwiczenie | Widzi je | Zmienia i usuwa je |
|---|---|---|
| globalne (`creatorUserId` `null` albo `"1"`) | każdy | tylko administrator |
| własne | jego autor (i administrator) | jego autor albo administrator |

`GET /api/exercises` zwraca ćwiczenia globalne i własne wołającego, od najnowszych, z
`count`; administrator też dostaje tylko te, nie prywatne innych użytkowników.
`GET /api/exercises/{id}` na prywatne ćwiczenie innego użytkownika odpowiada 404 `Nie znaleziono ćwiczenia`,
jakby nie istniało; administratorowi zwraca każde ćwiczenie. `creator` ćwiczenia niesie tylko
id i imię z nazwiskiem, nigdy e-maila ani skrótu hasła.

### Odmowy endpointów REST (PWA)

| HTTP | Błąd | Kiedy |
|---|---|---|
| 401 | `Brak tokenu autoryzacji` | brak tokenu |
| 400 | `Nieprawidłowe dane` (z `details`) | `name` puste albo dłuższe niż 200 znaków, `muscleGroups` puste albo z nieznaną partią, id, które nie jest UUID, nieznany filtr `muscleGroup` |
| 403 | `Brak uprawnień do tworzenia globalnych ćwiczeń` | `isGlobal: true` od użytkownika, który nie jest administratorem |
| 404 | `Nie znaleziono ćwiczenia` | id nie istnieje (także dla `PATCH` i `DELETE`) albo `GET` prywatnego ćwiczenia innego użytkownika |
| 403 | `Możesz edytować tylko własne ćwiczenia` | `PATCH` globalnego albo cudzego ćwiczenia |
| 403 | `Możesz usuwać tylko własne ćwiczenia` | `DELETE` globalnego albo cudzego ćwiczenia |
| 409 | `Tego ćwiczenia używają treningi lub plany innych osób, więc nie można go usunąć` | `DELETE` (także administratora) ćwiczenia, którego używa trening albo plan innego użytkownika |

Nieznane pola ciała są odrzucane. `PATCH` zmienia tylko podane pola.

### Operacje aplikacji

Każda operacja dostaje własny wynik w odpowiedzi pusha; odmowa nie zatrzymuje pozostałych, a
ten sam `opId` wysłany ponownie dostaje zapisaną odpowiedź (`applied` wraca jako `duplicate`).

| Operacja | Wynik |
|---|---|
| `exercise.create` | `applied`; to samo `id`, które już istnieje i należy do użytkownika, to znowu `applied` (idempotentne); cudze `id` → `rejected` `forbidden`; `isGlobal` od nie-administratora → `rejected` `forbidden` z `Brak uprawnień do tworzenia globalnych ćwiczeń`; złe pola → `rejected` `validation` |
| `exercise.update` | brak → `rejected` `not_found` (`Nie znaleziono ćwiczenia`); globalne albo cudze → `rejected` `forbidden` (`Możesz edytować tylko własne ćwiczenia`) z aktualnym stanem; `at` starsze niż ostatnia zmiana rekordu → `superseded` z aktualnym stanem; inaczej `applied` |
| `exercise.delete` | brak → `applied` (już nie ma); globalne albo cudze → `rejected` `forbidden` (`Możesz usuwać tylko własne ćwiczenia`); używane przez trening albo plan innego użytkownika → `rejected` `conflict`; inaczej `applied`, z tą samą kaskadą co `DELETE` |

Aplikacja sprawdza te same reguły na telefonie przed zapisem (`mobile/src/domain/validation.ts`,
`mobile/src/db/repositories/exercises.ts`), z własnymi polskimi komunikatami; liczy się
sprawdzenie na serwerze.

### Zdjęcia

Zdjęcia to wiersze `ExercisePhoto` z `photoStage` (`START`, `MIDDLE`, `END`); każdy odczyt
zwraca je w tej kolejności (`backend/src/common/photoOrder.ts`). Pliki są serwowane z
`/uploads/`. Właściciel dodaje zdjęcia do ćwiczeń globalnych bezpośrednio w bazie skryptem, poza
oboma klientami. `POST /api/exercises` przyjmuje też `photos`, od każdego użytkownika, ale
żaden klient ich nie wysyła (zobacz otwarte pytania).

Kopie offline (#143): aplikacja po każdej synchronizacji pobiera zdjęcia ćwiczeń z aktywnego
planu, z ulubionych planów i z aktywnego treningu do pamięci dyskowej expo-image
(`mobile/src/features/workouts/photoPrefetch.ts`); PWA wkłada je do Cache Storage
`exercise-photos`, z którego jej service worker najpierw serwuje obrazy
(`frontend/src/utils/photoPrefetch.ts`, `vite.config.ts`). Które adresy: wspólny fixture
`shared/parity/photoCache.json`.

## Skutki uboczne

- **Log synchronizacji:** trigger na tabeli ćwiczeń i na tabeli zdjęć zapisuje zmianę do
  `sync_changes` przy każdym wstawieniu, zmianie i usunięciu — dla wszystkich, gdy ćwiczenie
  jest globalne, w przeciwnym razie tylko dla autora. Zapisy REST z PWA i push aplikacji
  trafiają do logu tak samo, więc aplikacja dowiaduje się o zmianie zrobionej w PWA przy
  następnym pobraniu, a usunięte ćwiczenie przychodzi do niej w `deletes`.
- **Kaskady usunięcia** w bazie: pozycje treningów z seriami, pozycje planów, statystyki
  użytkownika dla ćwiczenia i notatki oczekujące znikają razem z nim.

## Czego testy e2e nie pokrywają

- **Prawa administratora** (ćwiczenia globalne, cudze ćwiczenia): stack e2e nie ma
  administratora i żadne API go nie tworzy. Reguły są w tabelach powyżej.
- **Praca offline**: kolejka PWA i outbox aplikacji to kod klientów; testy wysyłają te same
  requesty, które klienty wysyłają po powrocie do sieci.
- **Pliki zdjęć**: testy sprawdzają kolejność wierszy zdjęć, nie pliki pod `/uploads/`.

## Otwarte pytania

- `POST /api/exercises` przyjmuje `photos` z dowolnym URL od każdego użytkownika, choć żaden
  klient ich nie wysyła, a zdjęcia dodaje tylko właściciel. Czy tak ma być? Bez zmian tutaj.
- `PATCH` albo `DELETE` prywatnego ćwiczenia innego użytkownika odpowiada 403, a `GET` tego
  samego 404: dwa pierwsze zdradzają, że id istnieje.

## ADR-y

[006](../../adr/006-two-clients-one-backend.md) (dwa klienty na jednym backendzie),
[010](../../adr/010-business-processes-bpmn-and-postman.md) (ten folder),
[040](../../adr/040-results-per-gym-filter.md) (filtr siłowni i wyniki per siłownia).
