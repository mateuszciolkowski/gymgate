---
paths: [backend/src/modules/feedback/**, backend/src/modules/admin/admin.routes.ts, frontend/src/features/admin/Reports.tsx, frontend/src/features/admin/Journal.tsx]
owner: "@mateuszciolkowski"
status: accepted
date: 2027-01-01
---

# ADR 176 — The Admin Handles Reports in the Panel and GitHub Keeps Them

Extends [ADR 132](132-admin-always-sees-the-place.md): "Dziennik" has one more view.

## Context

"Zgłoś uwagę" in both clients makes an issue on GitHub. The owner reads and closes them there, and asked to do it from the admin panel (#692).

## Decision

1. **GitHub stays the only place where reports are kept.** The server reads and changes the issues with the token that already creates them (`GET /api/admin/feedback`, `PATCH /api/admin/feedback/:number`). There is no table.
2. A report is open, done or rejected: an open issue, one closed as completed, one closed as not planned.
3. Only issues with the label `feedback` can be read or changed. The label is checked before every change, because the token may change every issue of the repository.
4. The view is the third one in "Dziennik", "Zgłoszenia". A tap saves at once and "Cofnij" takes it back; there are no windows. The admin panel is in the PWA only, and so is this.
5. The admin can describe a report better ("Edytuj", in the card). The message in the issue is replaced and its title follows; what the client added under it stays. The author's words stay in GitHub's history of the issue.
6. The panel does not say who sent a report: the issue never carried it, and people were not told that it would be linked to them.

## Alternatives considered

- A table with a copy of the reports: two states to keep the same, and the old reports would have to be imported.
- A sixth item in the panel's menu: too narrow on a phone.
- Notes as comments beside the message: the owner chose to edit the message.
- An answer to the person: it needs the link to the person, and a place for it in both clients. Not asked for.

## Consequences

- Without GitHub the view says so and nothing changes; sending a report is not affected.
- The development server changes the same issues as production when it has the token.
- **Guardrail:** `feedback.service.test.ts`, "reports" in `admin.itest.ts`, `reports.test.tsx`.

---

<!-- PL -->

# ADR 176 — Admin obsługuje zgłoszenia w panelu, a trzyma je GitHub

Rozszerza [ADR 132](132-admin-always-sees-the-place.md): „Dziennik” ma jeden widok więcej.

## Kontekst

„Zgłoś uwagę” w obu klientach tworzy issue na GitHubie. Właściciel czyta je i zamyka tam, a poprosił, żeby dało się to robić z panelu admina (#692).

## Decyzja

1. **GitHub zostaje jedynym miejscem, w którym są zgłoszenia.** Serwer czyta i zmienia issue tokenem, który już je tworzy (`GET /api/admin/feedback`, `PATCH /api/admin/feedback/:number`). Nie ma tabeli.
2. Zgłoszenie jest otwarte, zrobione albo odrzucone: otwarte issue, zamknięte jako ukończone, zamknięte jako nieplanowane.
3. Czytać i zmieniać można tylko issue z etykietą `feedback`. Etykieta jest sprawdzana przed każdą zmianą, bo token może zmienić każde issue w repozytorium.
4. To trzeci widok w „Dzienniku”, „Zgłoszenia”. Dotknięcie zapisuje od razu, a „Cofnij” to odwraca; nie ma okien. Panel admina jest tylko w PWA, więc to też.
5. Admin może lepiej opisać zgłoszenie („Edytuj”, na karcie). Treść w issue jest zastępowana, a tytuł idzie za nią; to, co klient dopisał pod spodem, zostaje. Słowa autora zostają w historii issue na GitHubie.
6. Panel nie mówi, kto wysłał zgłoszenie: issue nigdy tego nie zawierało, a ludziom nie mówiliśmy, że będzie z nimi powiązane.

## Rozważane alternatywy

- Tabela z kopią zgłoszeń: dwa stany do pilnowania, a stare zgłoszenia trzeba by zaimportować.
- Szósta pozycja w menu panelu: za ciasno na telefonie.
- Notatki jako komentarze obok treści: właściciel wybrał edycję treści.
- Odpowiedź do osoby: wymaga powiązania z osobą i miejsca w obu klientach. Nikt o to nie prosił.

## Konsekwencje

- Bez GitHuba widok o tym mówi i nic się nie zmienia; wysyłanie zgłoszeń działa niezależnie.
- Serwer deweloperski zmienia te same issue co produkcja, gdy ma token.
- **Zabezpieczenie:** `feedback.service.test.ts`, „reports” w `admin.itest.ts`, `reports.test.tsx`.
