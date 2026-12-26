---
paths: [backend/src/modules/admin/**, backend/src/modules/coach/coach.service.ts, frontend/src/features/admin/**]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-26
---

# ADR 108 — An Admin Changes People's Plans With the Coach's Editor

Supersedes point 3 of ADR 107 (the panel only looks) and its remark that every later stage asks for the password. The rest of 107 holds.

## Context

Stage 2 of the admin panel (#419): the owner arranges plans for other people without a coach's code. The coach module (ADR 074) already changes someone else's plan safely: in that person's transaction, with a check for changes made meanwhile, one version and one message.

## Decision

1. The admin uses the same service and the same screens as a coach. Only the permission check differs: a link for a coach, `isAdmin` for an admin. No second editor.
2. The person gets the same card on Start. It is now titled "Twój plan się zmienił" in both clients and signed with the coach's name or "Administrator GymGate". There is no refusing, as with a coach.
3. Every change writes an entry in `admin_log` in the same transaction, with the plan's days before and after, so a mistake can be undone by hand. "Dziennik" shows who, whom and which plan. The plan contents go away with the person's account; the entry itself stays for its year.
4. Reading the person again within ten minutes is one visit and one entry.
5. No password question for plans: a change is visible to the person, recorded and can be undone. Changing or deleting an account (stage 5) will ask.
6. Drafts of the panel are kept apart from a coach's drafts in the browser, because "Podopieczni" clears drafts of people who are not trainees.

## Alternatives considered

- Making the admin a coach of everybody: takes the one coach place and shows a cooperation the person never agreed to.
- Separate endpoints with their own writing code: two places to keep safe for sync.

## Consequences

- An app installed before this change shows "Trener zmienił Twój plan" above "Administrator GymGate" until it is updated.
- Someone who takes over an admin account can also change plans; the log and the card make it visible.
- The privacy policy (1.6) says the administrator may change plans and that the person is told.
- **Guardrail:** `admin.itest.ts` (access, conflict, log with before and after, notice) and `coach.itest.ts` for the shared code.

<!-- PL -->

# ADR 108 — Admin zmienia plany innych edytorem trenera

Zastępuje punkt 3 z ADR 107 (panel tylko pokazuje) i uwagę, że każdy kolejny etap pyta o hasło. Reszta 107 obowiązuje.

## Kontekst

Etap 2 panelu admina (#419): właściciel układa plany innym bez kodu trenera. Moduł trenera (ADR 074) już umie bezpiecznie zmienić cudzy plan: w transakcji tej osoby, ze sprawdzeniem zmian zrobionych w międzyczasie, z jedną wersją i jedną wiadomością.

## Decyzja

1. Admin używa tego samego serwisu i tych samych ekranów co trener. Różni się tylko sprawdzenie uprawnień: powiązanie u trenera, `isAdmin` u admina. Drugiego edytora nie ma.
2. Osoba dostaje tę samą kartę na Starcie. W obu klientach ma teraz tytuł „Twój plan się zmienił” i podpis: imię i nazwisko trenera albo „Administrator GymGate”. Odrzucić się nie da, tak jak u trenera.
3. Każda zmiana zapisuje wpis w `admin_log` w tej samej transakcji, z dniami planu przed i po, więc pomyłkę da się cofnąć ręcznie. „Dziennik” pokazuje kto, komu i który plan. Treść planu znika razem z kontem tej osoby; sam wpis zostaje na swój rok.
4. Ponowne wczytanie osoby w ciągu dziesięciu minut to jedna wizyta i jeden wpis.
5. Przy planach nie pytamy o hasło: osoba widzi zmianę, jest zapisana i da się ją cofnąć. Zmiana lub usunięcie konta (etap 5) zapyta.
6. Szkice z panelu są w przeglądarce oddzielone od szkiców trenera, bo „Podopieczni” kasują szkice osób, które nie są podopiecznymi.

## Rozważane alternatywy

- Admin jako trener wszystkich: zajmuje jedyne miejsce trenera i pokazuje współpracę, na którą nikt się nie zgodził.
- Osobne adresy z własnym kodem zapisu: dwa miejsca do pilnowania przy synchronizacji.

## Konsekwencje

- Apka zainstalowana przed tą zmianą pokazuje „Trener zmienił Twój plan” nad „Administrator GymGate”, dopóki nie zostanie zaktualizowana.
- Kto przejmie konto admina, może też zmieniać plany; widać to w dzienniku i na karcie.
- Polityka prywatności (1.6) mówi, że administrator może zmienić plan i że osoba się o tym dowie.
- **Zabezpieczenie:** `admin.itest.ts` (dostęp, konflikt, dziennik z przed i po, wiadomość) i `coach.itest.ts` dla wspólnego kodu.
