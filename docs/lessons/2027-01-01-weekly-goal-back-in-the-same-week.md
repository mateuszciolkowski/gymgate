---
paths: [frontend/src/utils/weeklyStreak.ts, mobile/src/domain/weeklyStreak.ts, backend/src/modules/user/weeklyGoals.ts]
owner: "@mateuszciolkowski"
date: 2027-01-01
---

# Going back to last week's goal in the same week did nothing

## Symptom

The goal was 3, the user set 2 and, in the same week, 3 again. The account kept 2, in the PWA and in the app.

## Root cause

`changeGoal` in both clients left this week's entry out when the goal equalled last week's, which was right while the list was replaced as a whole. Since ADR 025 and 026 the server merges the list by week and keeps every week the request does not name, because such a list may come from an older copy. So the missing entry read as "no change", not as "remove it".

## Fix

`changeGoal` always sends this week's entry. The server did not change: it cannot tell a removed entry from an older copy. App builds installed before the fix behave as before until they are updated. The coach's and the admin's way (`goalChange` in `personSettings.ts`) always sent the entry.

## How to detect next time

The `changeGoal` cases in `shared/parity/weeklyStreak.json` and "going back to last week's goal needs this week's entry in the request" in `weeklyGoals.test.ts`. When a write changes from replace to merge, look for clients that say something by leaving it out.

---

<!-- PL -->

# Powrót do celu z poprzedniego tygodnia w tym samym tygodniu nic nie dawał

## Objaw

Cel wynosił 3, użytkownik ustawił 2, a w tym samym tygodniu znowu 3. Na koncie zostawało 2, w PWA i w aplikacji.

## Przyczyna

`changeGoal` w obu klientach pomijał wpis bieżącego tygodnia, gdy cel był taki sam jak tydzień wcześniej. Było to poprawne, dopóki lista była zastępowana w całości. Od ADR 025 i 026 serwer scala listę po tygodniach i zachowuje każdy tydzień, którego żądanie nie wymienia, bo taka lista może pochodzić ze starszej kopii. Brak wpisu znaczył więc „bez zmian”, a nie „usuń”.

## Naprawa

`changeGoal` zawsze wysyła wpis bieżącego tygodnia. Serwer się nie zmienił: nie odróżni usuniętego wpisu od starszej kopii. Wersje aplikacji zainstalowane przed poprawką działają po staremu do aktualizacji. Droga trenera i admina (`goalChange` w `personSettings.ts`) zawsze wysyłała ten wpis.

## Jak wykryć następnym razem

Przypadki `changeGoal` w `shared/parity/weeklyStreak.json` i „going back to last week's goal needs this week's entry in the request” w `weeklyGoals.test.ts`. Gdy zapis zmienia się z zastępowania na scalanie, szukaj klientów, którzy coś mówią przez pominięcie.
