---
paths: [backend/src/modules/coach/clientSettings.service.ts, backend/src/modules/coach/coach.service.ts, frontend/src/features/coach/ClientWeight.tsx, frontend/src/features/coach/ClientSettings.tsx, frontend/src/features/coach/CoachRow.tsx, mobile/src/features/coach/ClientWeight.tsx, mobile/src/features/coach/ClientSettings.tsx, mobile/src/features/coach/CoachRow.tsx, shared/parity/personSettings.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-01
---

# ADR 175 — A Coach Sees and Changes Weight and Gym With the Trainee's Consent

Supersedes in [ADR 074](074-coach-and-trainees.md) point 6 the words "body weight" and "gyms". Extends [ADR 174](174-coach-and-admin-change-settings.md).

## Context

The owner wants a coach to see and change a trainee's body weight and gym. Present trainees agreed to a text that promised the opposite, and installed apps still show that text. Body weight may be health data.

## Decision

1. **`coach_links.sharesWeightAndGym`**, false by default, holds the consent. Every link made before stays without it.
2. An accept sets it only when the client says that its question named weight and gym (`weightAndGym: true`). An older app does not say it.
3. **The trainee switches it at any time**: Ustawienia → "Trener widzi wagę i siłownię" (`PATCH /api/coach/links/:id`). Only the trainee can.
4. **The server decides.** With the consent the coach's settings also have `bodyWeights` and `gym` (the default gym and the gyms only the trainee sees) and the coach may change the default gym and the weight of a day. Without it both fields are absent and a change is 403, whole.
5. The coach picks from the gyms the trainee can see, and never adds one.
6. A change joins the trainee's card from ADR 174.
7. **An admin gets the default gym, never the weight.** The weight is in no log: the admin's entries cannot have it, and the activity journal says only that settings were changed.
8. Workouts still come without gym, machine and notes.

## Alternatives considered

- Consent only through a new invitation: a trainee would have to end the cooperation first, and could not take back the weight alone.
- Turning it on for present trainees: they agreed to something else.

## Consequences

- Present trainees are not asked. The coach's tab says where the trainee can share them.
- Messages already on Start keep the weight the coach entered; they belong to the trainee and go with their account.
- **Guardrail:** "weight and gym" in `clientSettings.itest.ts`, `personSettings.json` in both parity suites, `clientSettings.test.tsx` and `coach.test.tsx` (PWA), `coachPanel.test.tsx` and `coach.test.tsx` (app).

<!-- PL -->

# ADR 175 — Trener widzi i zmienia wagę i siłownię za zgodą podopiecznego

Zastępuje w [ADR 074](074-coach-and-trainees.md) w punkcie 6 słowa „waga ciała” i „siłownie”. Rozszerza [ADR 174](174-coach-and-admin-change-settings.md).

## Kontekst

Właściciel chce, żeby trener widział i zmieniał wagę i siłownię podopiecznego. Obecni podopieczni zgodzili się na tekst, który obiecywał coś przeciwnego, a zainstalowane aplikacje nadal go pokazują. Waga ciała może być daną o zdrowiu.

## Decyzja

1. **`coach_links.sharesWeightAndGym`**, domyślnie false, trzyma zgodę. Każda wcześniejsza współpraca zostaje bez niej.
2. Przyjęcie zaproszenia ustawia ją tylko wtedy, gdy klient mówi, że jego pytanie wymieniało wagę i siłownię (`weightAndGym: true`). Starsza aplikacja tego nie mówi.
3. **Podopieczny przełącza ją w każdej chwili**: Ustawienia → „Trener widzi wagę i siłownię” (`PATCH /api/coach/links/:id`). Może to zrobić tylko podopieczny.
4. **Decyduje serwer.** Ze zgodą ustawienia u trenera mają też `bodyWeights` i `gym` (domyślna siłownia i siłownie, które widzi tylko podopieczny), a trener może zmienić domyślną siłownię i wagę z danego dnia. Bez zgody obu pól nie ma, a zmiana to w całości 403.
5. Trener wybiera z siłowni, które widzi podopieczny, i żadnej nie dodaje.
6. Zmiana dołącza do karty podopiecznego z ADR 174.
7. **Admin dostaje domyślną siłownię, nigdy wagę.** Wagi nie ma w żadnym dzienniku: wpisy admina nie mogą jej mieć, a dziennik aktywności mówi tylko, że zmieniono ustawienia.
8. Treningi nadal przychodzą bez siłowni, maszyny i notatek.

## Rozważane alternatywy

- Zgoda tylko przez nowe zaproszenie: podopieczny musiałby najpierw zakończyć współpracę i nie mógłby cofnąć samej wagi.
- Włączenie u obecnych podopiecznych: zgodzili się na coś innego.

## Konsekwencje

- Obecnych podopiecznych nikt nie pyta. Zakładka trenera mówi, gdzie podopieczny może je udostępnić.
- Wiadomości, które już są na Starcie, zachowują wagę wpisaną przez trenera; należą do podopiecznego i znikają z jego kontem.
- **Zabezpieczenie:** „weight and gym” w `clientSettings.itest.ts`, `personSettings.json` w obu zestawach parity, `clientSettings.test.tsx` i `coach.test.tsx` (PWA), `coachPanel.test.tsx` i `coach.test.tsx` (apka).
