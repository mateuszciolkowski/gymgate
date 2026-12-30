---
name: GymGate
description: Dziennik treningu siłowego. Ciemny, spokojny, czytelny z odległości wyciągniętej ręki.
colors:
  bg: "#0C1512"
  surface: "#16221D"
  surface2: "#212F2A"
  surface3: "#31413B"
  border: "#26342F"
  border-med: "rgba(255, 255, 255, 0.14)"
  border-strong: "rgba(255, 255, 255, 0.24)"
  text: "#F1F6F4"
  text-sub: "#BDCBC5"
  text-muted: "#9CAEA7"
  accent: "#2AD394"
  accent-hover: "#26BE85"
  accent-text: "#77E4B2"
  on-accent: "#01190E"
  active: "#F5A524"
  medal: "#F3C565"
  medal-bg: "#413315"
  error: "#FB817F"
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

Wartości wyżej to motyw domyślny, Szmaragd. Motywów jest 25: osiem klasycznych (cztery pary ciemny i jasny, ADR 092), „Własny” z palety użytkownika (ADR 033), cztery spokojne w wersji ciemnej i jasnej (ADR 082: kolor niosą powierzchnie, krój zostaje DM Sans) i cztery „crazy” w wersji ciemnej i jasnej (ADR 032, 042). Jedynym źródłem tokenów jest `frontend/src/index.css`; motywy aplikacji natywnej generuje z niego `npm run --prefix mobile gen:themes`.

**Key Characteristics:**
- Dwa klienty, jeden wygląd: PWA (`frontend/`) i aplikacja natywna (`mobile/`).
- Jeden akcent, jeden główny przycisk na ekranie.
- Głębia z odcieni powierzchni, nie z cieni.
- Liczby są treścią: ciężar, powtórzenia i czas czyta się pierwsze.

## Colors

Cztery stopnie ciemnej zieleni i jeden akcent. Tło każdego motywu ma jego odcień, a karta wyraźnie się od tła odcina (ADR 092).

- **Akcent** (`--gg-a1`, `--gg-btn-bg`): główna akcja, bieżący wybór, ukończony stan. Tekst w akcencie to `--gg-a2`.
- **Aktywny** (`--gg-active-*`, bursztyn): coś trwa albo czeka, na przykład baner planu.
- **Rekord** (`--gg-medal` na `--gg-medal-bg`): tylko rekordy (ADR 092).
- **Błąd** (`--gg-error`): błędy i usuwanie, zawsze z tekstem.
- **Dodane** (`--gg-success`): rzeczy dodane, zawsze z „+”. Tekst na `--gg-active-border` ma kolor `--gg-on-active`.
- **Neutralne**: tło, karta, wiersz i pole, element wciśnięty (`--gg-bg`, `--gg-surface`, `--gg-surface2`, `--gg-surface3`).

**The Token Rule.** Kolor w komponencie to zawsze zmienna `--gg-*` (PWA) albo `theme.colors.*` (aplikacja). Wpisany hex psuje pozostałe motywy.

## Typography

W motywach klasycznych wszystko jest w DM Sans. Klasa `font-barlow` daje inny krój tylko w motywach „crazy”; w klasycznych też jest to DM Sans i to jest zamierzony wygląd. Krój ozdobny ustawia motyw, nie komponent.

- **Skala na ścieżce treningu:** 12 (opis), 14 (treść), 16 (wartość). Mniejszych rozmiarów tam nie ma (#200).
- **Tytuł ekranu** 36, **tytuł okna** 20, wartości w panelu serii 36 (28 na niskim ekranie).
- Ciężary, powtórzenia i czasy mają cyfry równej szerokości (`num-tabular`, `tabularNums`).
- Pola w PWA mają na telefonie co najmniej 16 px, bo inaczej iOS przybliża stronę (#199).

## Layout

Jedna kolumna na telefon, od 360 px szerokości. Komputer (od 1024 px, tylko PWA, ADR 095) ma menu po lewej i części ekranu obok siebie; lista ćwiczeń zostaje w jednej kolumnie, a tekst 12 i 13 px rośnie o 1 px. Margines ekranu 20 px. Główna akcja jest w zasięgu kciuka: dolny pasek albo pełna szerokość karty. Elementy przyklejone do dołu uwzględniają `safe-area`.

**The 44 Rule.** Każdy element do dotknięcia ma pole co najmniej 44×44 (#168). Mniejszy wygląd dostaje `hit-44`, a pola sąsiadów na siebie nie nachodzą.

## Elevation & Depth

Motywy klasyczne są płaskie: karta to `--gg-surface` z ramką 1 px. Cień mają tylko rzeczy nad treścią: dolny pasek, okna i menu. Rozmycie tła jest tylko pod dolnym paskiem i oknem.

## Shapes

Promienie: 8 (drobne), 12 (przyciski, pola), 16 (karty, duże przyciski), pełny (filtry, dolny pasek). Komponent czyta je z tokenów, bo motyw może je zmienić.

## Components

Gotowe elementy są w `frontend/src/components/ui/` i `mobile/src/ui/`: Button, IconButton, FilterChip, TextField, Switch, Modal, ConfirmModal, EmptyState, Invite, ScreenHeader. Nowy ekran składa się z nich.

Puste miejsce nie mówi, czego brakuje, tylko co da dotknięcie, i ma jeden główny przycisk (`Invite`, ADR 141).

- **Button:** primary, secondary, danger, ghost. Wciśnięty zmniejsza się do 0,98, wyłączony ma 50% krycia, ładowanie pokazuje kółko z tekstem.
- **Karta głównego wyboru** („Dziś: Trening B”): ramka w akcencie i jedyny wypełniony przycisk na ekranie (ADR 073, 076).
- **Trening w toku:** na górze rząd zakładek z ćwiczeniami, pod nim tylko wybrane ćwiczenie; superseria ma jedną zakładkę (ADR 109). Czas treningu ze stoperem otwiera timer; odliczanie to pastylka nad dolnym paskiem, tylko gdy trwa (ADR 127). Ćwiczenie na czas ma jeden zielony przycisk „Licz czas”, który w tej samej karcie otwiera cel (duże cyfry, −5 s i +5 s, „Start”); w trakcie duży licznik, pasek ze znakiem celu i „Stop” (ADR 128).
- **Edytor serii:** jeden panel na dole ekranu z polami, −/+, cyframi i „Zapisz serię”; na liście wyróżniony wiersz z wartościami na bieżąco (ADR 094).
- **Lista:** wiersze w jednej karcie z kreską między nimi, nie osobne karty; liczba po prawej, akcent tylko dla rekordu (ADR 078).
- **Historia:** tygodnie w miesiącu, po prawej wynik celu, przy treningu liczba rekordów (ADR 093).
- **Filtry:** jedno okno, wybór działa od razu, włączone filtry jako chipy nad listą (ADR 078).
- **Szukanie:** `SearchField`, 48 px. Przełącznik widoków ekranu nie ma wypełnienia akcentem.
- **Usuwanie:** od razu, z „Cofnij” przez 5 s, bez pytania; pyta tylko usunięcie całego treningu (ADR 023).
- **Ruch:** każda animacja mówi, co się zmieniło: do 300 ms, tylko położenie, skala i przezroczystość, nigdy nie opóźnia stuknięcia (ADR 138). Kolory i kształt znacznika daje motyw. `prefers-reduced-motion` wyłącza wszystko. Tak samo tryb niskiego zużycia energii. Bez rozmycia tła i bez krzywych poza 0–1 (ADR 161).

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
- **Don't** pisz długich myślników w tekstach aplikacji: przecinek, dwukropek, „do”, a w zakresie łącznik (ADR 118).
- **Don't** używaj gradientowego tekstu, poświaty ani paska z jednej strony karty. Pasek, siatka i gruba ramka istnieją tylko w plikach motywów „crazy”.
- **Don't** powtarzaj propozycji, którą ktoś zamknął. Raz na urządzenie wystarczy.
- **Don't** usuwaj „Dziś” nad nazwą dnia jako „kickera”: to informacja, który dzień jest zalecany.
