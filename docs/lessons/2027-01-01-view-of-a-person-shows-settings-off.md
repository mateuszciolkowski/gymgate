---
paths: [frontend/src/contexts/AuthContext.tsx, frontend/src/utils/viewAs.ts]
owner: "@mateuszciolkowski"
date: 2027-01-01
---

# An Admin's View of a Person Showed Every Setting as Off

## Symptom

An admin opened a person's account with "Zobacz jak ta osoba" and saw weight hints and training settings off, although the person had them on (#717).

## Root cause

Screens read settings from the device's storage. The view starts with an empty one in memory (ADR 110), and the code that copies the account's settings there skipped the view, so that it would not send anything. The defaults are "off", so the gap looked like a real value.

## Fix

The view takes the account's settings over before the first render and still sends nothing. The PWA also retries waiting changes when it is opened again, not only after the `online` event.

## How to detect next time

`AuthContext.view.test.tsx`. A new setting read from the device's storage must also be filled in the view.

<!-- PL -->

# Podgląd osoby pokazywał wszystkie ustawienia jako wyłączone

## Objaw

Admin otworzył konto osoby przez „Zobacz jak ta osoba” i widział wyłączone podpowiedzi ciężaru i ustawienia treningu, choć ta osoba miała je włączone (#717).

## Przyczyna

Ekrany czytają ustawienia z pamięci urządzenia. Podgląd zaczyna z pustą pamięcią (ADR 110), a kod, który kopiuje tam ustawienia z konta, pomijał podgląd, żeby niczego nie wysłać. Wartość domyślna to „wyłączone”, więc brak danych wyglądał jak prawdziwy stan.

## Poprawka

Podgląd przejmuje ustawienia konta przed pierwszym wyświetleniem i nadal niczego nie wysyła. PWA ponawia też czekające zmiany po ponownym otwarciu, a nie tylko po zdarzeniu `online`.

## Jak wykryć następnym razem

`AuthContext.view.test.tsx`. Nowe ustawienie czytane z pamięci urządzenia trzeba uzupełnić także w podglądzie.
