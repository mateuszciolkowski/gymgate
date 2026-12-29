---
paths: [frontend/src/utils/syncManager.ts, frontend/src/utils/localStore.ts, frontend/src/utils/auth.ts, frontend/src/contexts/data/**]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-28
---

# ADR 124 — The PWA Saves a Change Before It Sends It

Extends ADR 003.

## Context

The PWA sent a change of a workout first and queued it only when the request failed. An app killed while sending never got to queue it, and the next refresh erased the set from the screen too. A Wi-Fi login page (200, HTML) counted as "saved", the hosting's own 404 as "deleted on the server". A workout could not be started while the server answered with errors. The owner: no set, weight or repetition may ever be lost.

## Decision

1. **Every change of a workout goes through `syncManager.sendChange`.** The changed workout and its queue entry are written in one IndexedDB transaction, flushed to the disk, before anything is sent. The entry leaves the queue only after an answer of our API.
2. **Only JSON is an answer of our API.** `authFetch` rejects anything else like a lost connection, and gives up on a body that does not end within 60 seconds.
3. **A server error (5xx) keeps the change**, stops the pass, so that nothing overtakes it, and uses up at most one attempt a minute. A refused set is never rolled back; a refused exercise, note or workout edit still is, because the server said no.
4. **A change behind another change of the same workout waits in the queue**, also when the earlier one is being sent right now.
5. **A workout with a change refused for good keeps this device's copy** at every refresh, until "Ponów" succeeds.
6. **Repeating is safe**: creates carry the same `clientId`, ids made on the device are unique, edits set a value.

## Alternatives considered

- Everything only through the queue, never directly: every tap would end in a full refresh, and messages such as "the plan is gone" would come too late.
- Moving the PWA to `POST /api/sync/push`: the target for one day, but a far bigger change.

## Consequences

- The native app already worked this way (`mobile/src/sync/outbox.ts`); no change there, only a test.
- Creating an exercise still goes out directly: the server does not recognise a repeated one, so repeating could make a double. A failure is shown at once.
- **Guardrail:** `dataLoss.test.tsx` (killed app, login page, hosting 404, 5xx, quick taps), `auth.test.ts`, `push.test.ts` in the app.

---

<!-- PL -->

# ADR 124 — PWA zapisuje zmianę, zanim ją wyśle

Rozszerza ADR 003.

## Kontekst

PWA najpierw wysyłała zmianę treningu, a do kolejki dodawała ją dopiero po błędzie. Aplikacja zabita podczas wysyłania nie zdążyła tego zrobić, a następne odświeżenie kasowało serię także z ekranu. Strona logowania Wi-Fi (200, HTML) liczyła się jako „zapisane”, a 404 samego hostingu jako „usunięte na serwerze”. Gdy serwer odpowiadał błędami, nie dało się zacząć treningu. Właściciel: żadna seria, ciężar ani powtórzenia nie mogą zginąć.

## Decyzja

1. **Każda zmiana treningu idzie przez `syncManager.sendChange`.** Zmieniony trening i wpis w kolejce powstają w jednej transakcji IndexedDB, zapisanej na dysk, zanim cokolwiek zostanie wysłane. Wpis znika z kolejki dopiero po odpowiedzi naszego API.
2. **Odpowiedź naszego API to tylko JSON.** Wszystko inne `authFetch` odrzuca jak brak połączenia, a z treści, która nie kończy się w 60 sekund, rezygnuje.
3. **Błąd serwera (5xx) zostawia zmianę**, kończy przebieg, żeby nic jej nie wyprzedziło, i zużywa najwyżej jedną próbę na minutę. Odrzucona seria nigdy nie jest wycofywana; odrzucone ćwiczenie, notatka lub edycja treningu nadal tak, bo serwer odmówił.
4. **Zmiana po innej zmianie tego samego treningu czeka w kolejce**, także gdy wcześniejsza jest właśnie wysyłana.
5. **Trening ze zmianą odrzuconą na stałe zachowuje kopię z tego urządzenia** przy każdym odświeżeniu, aż „Ponów” się uda.
6. **Powtórzenie jest bezpieczne**: tworzenie niesie to samo `clientId`, id nadane na urządzeniu są niepowtarzalne, a edycja ustawia wartość.

## Rozważane alternatywy

- Wszystko tylko przez kolejkę, nigdy wprost: każde dotknięcie kończyłoby się pełnym odświeżeniem, a komunikaty w rodzaju „planu już nie ma” przychodziłyby za późno.
- Przejście PWA na `POST /api/sync/push`: kiedyś docelowo, ale to dużo większa zmiana.

## Konsekwencje

- Aplikacja natywna już tak działała (`mobile/src/sync/outbox.ts`); bez zmian, tylko test.
- Tworzenie ćwiczenia nadal idzie wprost: serwer nie rozpoznaje powtórzonego, więc ponowienie mogłoby zrobić duplikat. Błąd widać od razu.
- **Zabezpieczenie:** `dataLoss.test.tsx` (zabita aplikacja, strona logowania, 404 hostingu, 5xx, szybkie dotknięcia), `auth.test.ts`, `push.test.ts` w aplikacji.
