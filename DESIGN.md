---
name: GymGate
description: Dziennik treningu siłowego. Ciemny, spokojny, czytelny z odległości wyciągniętej ręki.
colors:
  bg: "#0A0E0D"
  surface: "#141A18"
  surface2: "#1C2522"
  surface3: "#293531"
  border: "rgba(255, 255, 255, 0.05)"
  border-med: "rgba(255, 255, 255, 0.13)"
  border-strong: "rgba(255, 255, 255, 0.22)"
  text: "#F2F7F5"
  text-sub: "#A9BFB7"
  text-muted: "#82998F"
  accent: "#14BF88"
  accent-hover: "#0FA675"
  accent-text: "#45DDA8"
  on-accent: "#04140E"
  active: "#F5A524"
  error: "#F26464"
typography:
  display:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "36px"
    fontWeight: 700
    letterSpacing: "-0.03em"
  title:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "20px"
    fontWeight: 700
  value:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "16px"
    fontWeight: 700
  body:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 400
  label:
    fontFamily: "DM Sans, system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 500
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  full: "999px"
components:
  button-primary:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.md}"
    padding: "12px 18px"
    height: "44px"
  button-primary-hover:
    backgroundColor: "{colors.accent-hover}"
  button-primary-lg:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.on-accent}"
    rounded: "{rounded.lg}"
    padding: "15px 22px"
    height: "52px"
  button-secondary:
    backgroundColor: "{colors.surface2}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
  input:
    backgroundColor: "{colors.surface2}"
    textColor: "{colors.text}"
    rounded: "{rounded.md}"
    padding: "13px 14px"
  card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.lg}"
---

# Design System: GymGate

## Overview

Ekran ogląda ktoś między seriami: telefon w jednej ręce, spocone palce, kilkadziesiąt sekund. Wygląd ma zniknąć za zadaniem. Każdy ekran aplikacji to tryb **Operate**: znane wzorce, spójność i mało stuknięć są ważniejsze niż efekt. Ambicja oznacza tu precyzję, nie ozdoby.

Wartości wyżej to motyw domyślny, Szmaragd. Motywów jest 24: siedem klasycznych, „Własny” z palety użytkownika (ADR 033), cztery spokojne w wersji ciemnej i jasnej (ADR 082: kolor niosą powierzchnie, krój zostaje DM Sans) i cztery „crazy” w wersji ciemnej i jasnej (ADR 032, 042). Jedynym źródłem tokenów jest `frontend/src/index.css`; motywy aplikacji natywnej generuje z niego `npm run --prefix mobile gen:themes`.

**Key Characteristics:**
- Dwa klienty, jeden wygląd: PWA (`frontend/`) i aplikacja natywna (`mobile/`).
- Jeden akcent, jeden główny przycisk na ekranie.
- Głębia z odcieni powierzchni, nie z cieni.
- Liczby są treścią: ciężar, powtórzenia i czas czyta się pierwsze.

## Colors

Cztery stopnie prawie czarnej zieleni i jeden akcent.

- **Akcent** (`--gg-a1`, `--gg-btn-bg`): główna akcja, bieżący wybór, ukończony stan. Tekst w akcencie to `--gg-a2`.
- **Aktywny** (`--gg-active-*`, bursztyn): coś trwa albo czeka, na przykład baner planu.
- **Błąd** (`--gg-error`): błędy i usuwanie, zawsze z tekstem.
- **Dodane** (`--gg-success`): rzeczy dodane, zawsze z „+”. Tekst na `--gg-active-border` ma kolor `--gg-on-active`.
- **Neutralne**: tło, karta, wiersz i pole, element wciśnięty (`--gg-bg`, `--gg-surface`, `--gg-surface2`, `--gg-surface3`).

**The Token Rule.** Kolor w komponencie to zawsze zmienna `--gg-*` (PWA) albo `theme.colors.*` (aplikacja). Wpisany hex psuje pozostałe motywy.

## Typography

W motywach klasycznych wszystko jest w DM Sans. Klasa `font-barlow` daje inny krój tylko w motywach „crazy”; w klasycznych też jest to DM Sans i to jest zamierzony wygląd. Krój ozdobny ustawia motyw, nie komponent.

- **Skala na ścieżce treningu:** 12 (opis), 14 (treść), 16 (wartość). Mniejszych rozmiarów tam nie ma (#200).
- **Tytuł ekranu** 36, **tytuł okna** 20.
- Ciężary, powtórzenia i czasy mają cyfry równej szerokości (`num-tabular`, `tabularNums`).
- Pola w PWA mają na telefonie 16 px, bo inaczej iOS przybliża stronę (#199).

## Layout

Jedna kolumna na telefon, od 360 px szerokości. Margines ekranu 20 px. Główna akcja jest w zasięgu kciuka: dolny pasek albo pełna szerokość karty. Elementy przyklejone do dołu uwzględniają `safe-area`.

**The 44 Rule.** Każdy element do dotknięcia ma pole co najmniej 44×44 (#168). Mniejszy wygląd dostaje `hit-44`, a pola sąsiadów na siebie nie nachodzą.

## Elevation & Depth

Motywy klasyczne są płaskie: karta to `--gg-surface` z ramką 1 px. Cień mają tylko rzeczy nad treścią: dolny pasek, okna i menu. Rozmycie tła jest tylko pod dolnym paskiem i oknem.

## Shapes

Promienie: 8 (drobne), 12 (przyciski, pola), 16 (karty, duże przyciski), pełny (filtry, dolny pasek). Komponent czyta je z tokenów, bo motyw może je zmienić.

## Components

Gotowe elementy są w `frontend/src/components/ui/` i `mobile/src/ui/`: Button, IconButton, FilterChip, TextField, Switch, Modal, ConfirmModal, EmptyState, ScreenHeader. Nowy ekran składa się z nich.

- **Button:** primary, secondary, danger, ghost. Wciśnięty zmniejsza się do 0,98, wyłączony ma 50% krycia, ładowanie pokazuje kółko z tekstem.
- **Karta głównego wyboru** („Dziś: Trening B”): ramka w akcencie i jedyny wypełniony przycisk na ekranie (ADR 073, 076).
- **Karta ćwiczenia i edytor serii:** własna klawiatura cyfr, szara podpowiedź ostatniego ciężaru, która nigdy sama się nie zapisuje (ADR 047, 076).
- **Lista:** wiersze w jednej karcie z kreską między nimi, nie osobne karty; liczba po prawej, akcent tylko dla rekordu (ADR 078).
- **Filtry:** jedno okno, wybór działa od razu, włączone filtry jako chipy nad listą (ADR 078).
- **Szukanie:** `SearchField`, 48 px. Przełącznik widoków ekranu nie ma wypełnienia akcentem.
- **Usuwanie:** od razu, z „Cofnij” przez 5 s, bez pytania; pyta tylko usunięcie całego treningu (ADR 023).
- **Ruch:** 150 ms na zmianę stanu, krótkie wejście ekranu, bez choreografii. `prefers-reduced-motion` wyłącza animacje.

## Do's and Don'ts

### Do:
- **Do** zmieniaj oba klienty naraz, z testem w każdym (`docs/areas/two-clients.md`).
- **Do** sprawdź `docs/adr/` przed zmianą układu. Przyjęty ADR wygrywa z radą narzędzia; inny kierunek wymaga nowego ADR.
- **Do** oglądaj zmianę na 360, 375 i 390 px, w motywie ciemnym, jasnym i jednym „crazy”.
- **Do** pisz teksty po polsku, krótko, przycisk nazywa akcję („Zapisz serię”).
- **Do** licz stuknięcia na ścieżce treningu. Zmiana nie może ich dodać bez powodu.

### Don't:
- **Don't** wymyślaj nowego świata wizualnego, palety ani kroju. Nowy wygląd całej aplikacji to decyzja właściciela.
- **Don't** dawaj na ekran dwóch wypełnionych przycisków.
- **Don't** używaj gradientowego tekstu, poświaty ani paska z jednej strony karty. Pasek, siatka i gruba ramka istnieją tylko w plikach motywów „crazy”.
- **Don't** powtarzaj propozycji, którą ktoś zamknął. Raz na urządzenie wystarczy.
- **Don't** usuwaj „Dziś” nad nazwą dnia jako „kickera”: to informacja, który dzień jest zalecany.
