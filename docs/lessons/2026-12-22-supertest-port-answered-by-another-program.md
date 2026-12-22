---
paths: [backend/src/test/loopbackPort.ts, backend/vitest.integration.config.ts]
owner: "@mateuszciolkowski"
date: 2026-12-22
---

# A random 404 in integration tests came from another program

## Symptom

`npm run test:integration` on a Mac failed about once per hundred tests, each time in another file, with a 404 and an empty body from an endpoint that never answers 404. The same file passed when repeated. CI was always green.

## Root cause

supertest listens with `listen(0)`, which binds every address, and then calls `127.0.0.1`. macOS allows that bind on a port another program already holds on `127.0.0.1` only (Chrome, Electron and others hold a dozen such ports), and the narrower bind gets the connection. The other program answered the test.

## Fix

`backend/src/test/loopbackPort.ts` replaces port 0 with the next port from 20000–29999, below the range the system gives out at random. Asking for port 0 on `127.0.0.1` does not work here: with an address `listen` finishes later, and supertest reads the port at once.

## How to detect next time

A 404 with an empty body, in a different test each run. `lsof -nP -iTCP -sTCP:LISTEN` lists who holds ports above 49152.

<!-- PL -->

# Losowe 404 w testach integracyjnych pochodziło z innego programu

## Objaw

`npm run test:integration` na Macu padało mniej więcej raz na sto testów, za każdym razem w innym pliku, z 404 i pustą treścią od endpointu, który nigdy nie odpowiada 404. Ten sam plik po powtórzeniu przechodził. CI było zawsze zielone.

## Przyczyna

supertest nasłuchuje przez `listen(0)`, czyli na każdym adresie, a potem woła `127.0.0.1`. macOS pozwala na to także na porcie, który inny program trzyma już tylko na `127.0.0.1` (Chrome, Electron i inne trzymają kilkanaście takich portów), a połączenie dostaje ten węższy. Testowi odpowiadał obcy program.

## Poprawka

`backend/src/test/loopbackPort.ts` zamienia port 0 na kolejny z zakresu 20000–29999, poniżej puli, z której system rozdaje losowe. Port 0 na samym `127.0.0.1` tu nie działa: z adresem `listen` kończy się później, a supertest czyta port od razu.

## Jak wykryć następnym razem

404 z pustą treścią, za każdym razem w innym teście. `lsof -nP -iTCP -sTCP:LISTEN` pokazuje, kto trzyma porty powyżej 49152.
