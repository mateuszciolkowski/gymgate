# Lista kontrolna parytetu

Każda pozycja to funkcja lub stan PWA, który apka musi odtworzyć. Opis zachowania: `INWENTARYZACJA.md` (numer sekcji w nawiasie). Pozycję odhaczamy dopiero po sprawdzeniu w apce, z notatką o sposobie weryfikacji: `[x] … — test jednostkowy / E2E / zrzut vs wzorzec / ręcznie na symulatorze`.

Oznaczenia: `[ ]` do zrobienia, `[x]` zweryfikowane, `[~]` zrobione, niezweryfikowane na urządzeniu, `[o]` świadome odstępstwo (wpis w `DECYZJE.md`).

Stan: 167 z 254 pozycji zweryfikowanych.

## A. Start, logowanie, rejestracja, sesja (7)

- [~] A1 Ekran ładowania sesji: spinner i „Ładowanie...” — stan zbyt krótki, by go zobaczyć
- [x] A2 Logowanie: układ, pola, placeholdery, przycisk i jego stan „Logowanie...” — zrzut vs wzorzec (wg raportu agenta)
- [~] A3 Logowanie: blokada pól w trakcie — stan zbyt krótki, by go zobaczyć
- [x] A4 Logowanie: błąd „Nieprawidłowy email lub hasło” — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A5 Logowanie: błąd limitu prób „Zbyt wiele prób. Spróbuj ponownie później.” — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A6 Logowanie: czytelny komunikat przy braku sieci (odstępstwo od surowego błędu przeglądarki) — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A7 Logowanie: walidacja pól wymaganych, formatu e-mail i minimalnej długości hasła — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A8 Przejście logowanie ↔ rejestracja — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [~] A9 Rejestracja: układ, sześć pól, placeholdery, stan „Tworzenie konta...” — układ: zrzut vs wzorzec; „Tworzenie konta...” niewidziane
- [x] A10 Rejestracja: „Hasła nie są identyczne” — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A11 Rejestracja: hasło min. 8 znaków, litera i cyfra („Hasło musi mieć co najmniej 8 znaków”, „Hasło musi zawierać literę i cyfrę”, #344; wcześniej min. 6) — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A12 Rejestracja: imię i nazwisko minimum 2 znaki (teksty serwera, walidacja lokalna) — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A13 Rejestracja: „Nieprawidłowy email” — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A14 Rejestracja: „Użytkownik z tym emailem już istnieje” — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [~] A15 Rejestracja: pusty telefon nie jest wysyłany — wiersz w bazie bez telefonu, NULL niepotwierdzony
- [x] A16 Rejestracja: automatyczne zalogowanie po sukcesie — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A17 Sesja przetrwa restart apki; apka otwiera się od razu z danych lokalnych — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A18 Weryfikacja sesji w tle; wylogowanie tylko przy jawnym odrzuceniu (401/403) — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [~] A19 Brak sieci i błędy 5xx nie wylogowują — brak sieci w Maestro (zatrzymany backend); 5xx tylko test jednostkowy
- [~] A20 Istniejące konto z PWA loguje się i widzi wszystkie swoje dane — konto z seeda; bez porównania z danymi utworzonymi w PWA
- [x] A21 Wylogowanie z szuflady i z ustawień — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] A22 Dane lokalne rozdzielone per konto (naprawa B7) — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [~] A23 Logowanie: link „Nie pamiętasz hasła?” do ekranu przypomnienia hasła — test komponentu; niesprawdzone na urządzeniu
- [~] A24 Przypomnienie hasła: pole e-mail, zawsze ten sam neutralny komunikat (konto istnieje lub nie), link otwiera się w przeglądarce (D-84) — test komponentu i sesji
- [~] A25 Rejestracja: wymagane pole „Akceptuję Regulamin i Politykę prywatności” z dwoma linkami, wysyłane `termsVersion: "1.0"` — test komponentu i sesji; przepływ Maestro `register.yaml` zaktualizowany, nieuruchomiony
- [~] A26 Hasło zmienione lub zresetowane na innym urządzeniu: 401 na token i odświeżenie, stan „zaloguj się ponownie”, dane zostają — test sesji

## B. Nawigacja i szkielet (8.1, 8.2, 3.1)

- [x] B1 Ekran startowy: Treningi — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [~] B2 Dolny pasek: trzy zakładki z ikonami, stan aktywny (tło, kolor, grubość kreski) — widoczne w Maestro i na zrzutach, bez dokładnego porównania
- [x] B3 Przycisk szuflady ☰ w górnym pasku (obok znacznika synchronizacji) na ekranach głównych, nie na dolnym pasku (#141) — `StatusFrame.test.tsx` (apka), `SyncStatusChip.test.tsx` (PWA), Maestro `top-menu`
- [x] B4 Dolny pasek: „Trenuj” (dawniej „Nowy trening”, układ: AQ1) bez aktywnego treningu — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] B5 Dolny pasek: pastylka z licznikiem przy aktywnym treningu, prowadzi do treningu — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [ ] B6 Dolny pasek: żadna zakładka nie jest aktywna na ekranie treningu
- [~] B7 Dolny pasek: pływający, rozmyte tło, margines bezpieczny od dołu — widoczne w Maestro i na zrzutach, bez dokładnego porównania
- [~] B8 Szuflada: otwarcie przyciskiem, zamknięcie przyciskiem i tłem — przycisk w Maestro; dotknięcie tła niesprawdzone
- [~] B9 Szuflada: gest otwarcia od krawędzi (PWA na każdym ekranie, apka na zakładkach, D-121) i zamknięcia przeciągnięciem, progi 35% / 30% — PWA: `NavigationDrawer.test.tsx`; apka: progi w teście jednostkowym; gest niesprawdzony na symulatorze
- [x] B10 Szuflada: profil z inicjałami, imieniem, nazwiskiem, e-mailem — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] B11 Szuflada: pięć pozycji, wyróżnienie aktywnej, przejście i zamknięcie — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] B12 Szuflada: „Wyloguj się”, „GymGate v1.0.0” — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [ ] B13 Ekrany podrzędne na natywnym stosie z gestem cofania
- [x] B14 Powrót z „Nowe ćwiczenie” do treningu z automatycznym dodaniem ćwiczenia — Maestro na symulatorze iOS (Etapy 7–8, wg raportów agentów)
- [x] B15 Powrót z „Nowe ćwiczenie” do formularza planu z zachowanym szkicem i dopisanym ćwiczeniem — Maestro na symulatorze iOS (Etapy 7–8, wg raportów agentów)
- [x] B16 Powrót z „Nowe ćwiczenie” do listy ćwiczeń — Maestro na symulatorze iOS (Etapy 7–8, wg raportów agentów)
- [ ] B17 Zniknięcie otwartego treningu wraca do listy
- [ ] B18 Animacja wejścia ekranu zastąpiona natywnym przejściem; ograniczenie ruchu respektowane

## C. Lista treningów (2)

- [x] C1 Nagłówek „Dziennik treningowy” / „Treningi” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] C2 Pasek aktywności: liczba treningów (ostatnie 12 miesięcy) i serii, znacznik „Aktywność” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] C3 Pasek aktywności: wartości zastępcze bez podsumowania — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] C4 Sekcja „Trening w toku”: karta, teksty, przycisk „Wróć”, pulsująca kropka — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [~] C5 Sekcja „Trening w toku”: więcej niż jeden trening DRAFT — zbudowane, w danych testowych tylko jeden DRAFT
- [x] C6 „Historia sesji” z licznikiem — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] C7 Sortowanie „Od najnowszych” / „Od najstarszych” (widoczne przy więcej niż jednym) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] C8 Karta treningu: nazwa lub „Trening”, czas, data, siłownia, liczba ćwiczeń i serii — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [ ] C9 Stan ładowania „Ładowanie sesji...”
- [ ] C10 Stan pusty „Brak ukończonych treningów”
- [ ] C11 Płynne przewijanie długiej historii (setki treningów)

## D. Nowy trening (2.3)

- [x] D1 Arkusz: tytuł, podtytuł, uchwyt, zamknięcie tłem — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D2 Pola nazwy i siłowni z placeholderami — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D3 Data: domyślnie dziś, maksimum dziś, format wyświetlania, natywny wybór — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D4 Wybór planu: widoczny tylko przy planach ulubionych lub wbudowanych — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D5 Wybór planu: „Zacznij bez planu”, ulubione pierwsze ze znacznikiem, liczba ćwiczeń — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D6 Wybór planu wpisuje nazwę skróconą wg reguły (puste pole lub nazwa poprzedniego planu) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D7 „Rozpocznij” / „Tworzenie…”, blokada podwójnego wysłania — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D8 Data z bieżącą godziną jako `workoutDate` — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D9 Po utworzeniu przejście do treningu; trening staje się aktywny — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D10 Błąd utworzenia: komunikat i odblokowanie — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D11 Przy aktywnym treningu przycisk prowadzi do niego zamiast otwierać arkusz — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] D12 Tworzenie działa offline — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)

## E. Ekran treningu: aktywny (1)

- [x] E1 Górny pasek: wróć, nazwa lub „Trening”, data z godziną — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E2 Przycisk edycji otwiera modal szczegółów — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E3 „Usuń trening” z potwierdzeniem i powrotem do listy — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E4 Karta „Czas trwania” z licznikiem MM:SS tykającym co sekundę — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [~] E5 Licznik poprawny po zablokowaniu ekranu, tle i zabiciu apki — tło i zabicie apki sprawdzone w Maestro; blokada ekranu nie
- [x] E6 Reguła porzuconego treningu (2 h) w liczniku — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E7 Etykieta siłowni — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E8 Przycisk „Notatki” i karta „Notatki do treningu” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E9 Znacznik „Plan {zrobione}/{wszystkie}” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E10 Baner „Kolejne z planu” z dodaniem ćwiczenia — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E11 „Pomiń” ćwiczenie z planu (także offline; naprawa B4) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E12 „Wszystkie ćwiczenia z planu zostały dodane” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E12b „Dodaj wszystkie (N)” w banerze, „Dodaj pozostałe (N)” na liście planu, „Dodaj cały plan (N)” / „Dodaj następne” w pustym treningu (#337) — testy jednostkowe + fixture planNext
- [x] E13 Algorytm następnego ćwiczenia: kolejność planu, bez dodanych i pominiętych — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E14 Przyciski „Dodaj ćwiczenie” i „Zakończ trening” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E15 Stan „Brak ćwiczeń w tej sesji” z podpowiedzią — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] E16 Zakończenie: blokada bez ćwiczeń (tekst) — test jednostkowy
- [x] E17 Zakończenie: blokada przy ćwiczeniu bez serii (tekst z nazwą) — test jednostkowy
- [x] E18 Zakończenie: wysyła czas z licznika, wraca do listy, czyści aktywny trening — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [~] E19 Zakończenie: błąd „Nie udało się zapisać treningu” — ścieżka błędu niewywołana
- [~] E20 Stan ładowania i błędu ekranu — ścieżka błędu niewywołana
- [x] E21 Trening usunięty gdzie indziej: komunikat i powrót — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)

## F. Karta ćwiczenia w treningu (1.6–1.8)

- [x] F1 Nagłówek: numer, nazwa z ucinaniem, etykiety grup, licznik serii — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F2 Notatka przeniesiona „Uwaga: "…"” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [~] F3 Przycisk zdjęcia (gdy są zdjęcia) — test jednostkowy; brak zdjęć w danych
- [x] F4 „Usuń ćwiczenie” z potwierdzeniem — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F5 Rozwijanie: jedna karta naraz, obrót strzałki — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F6 „Ostatnio” z seriami poprzedniego treningu (także niezakończonego) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F7 „Ostatnio” ze statystyk, gdy brak poprzedniego treningu — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F8 „Rekord” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F9 „Brak zapisanych serii.” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F10 Wiersz serii: numer, ciężar, powtórzenia, przyciski edycji i usunięcia — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [o] F11 Szkic otwiera się automatycznie dla ćwiczenia bez serii — D-49
- [x] F12 Zwinięcie karty kasuje szkic — test jednostkowy
- [x] F13 Wartości domyślne szkicu automatycznego (poprzednia seria o tym numerze → statystyki → 0/1) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F14 Wartości domyślne po „+ Dodaj serię” (ostatnia seria → poprzedni trening → statystyki → 0/1) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F15 „+ Dodaj serię” nieaktywny przy otwartym szkicu — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [~] F16 Nowa seria dodana dotknięciem „+ Dodaj serię” (lub zatwierdzeniem edytora) przewija się nad dolny pasek i klawiaturę numeryczną, tylko gdy jest zasłonięta; serie z synchronizacji nie przewijają (#345) — testy jednostkowe w obu klientach; na urządzeniu niesprawdzone
- [ ] F16 Numer serii = największy numer + 1
- [x] F17 Walidacja serii i komunikat; pusty ciężar = 0 — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F18 Klawiatura numeryczna z separatorem dziesiętnym dla ciężaru, bez separatora dla powtórzeń; krok 0,5 — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F19 Zatwierdzenie z klawiatury — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F20 Anulowanie szkicu — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F21 Edycja serii: tylko zmienione pola, brak żądania bez zmian — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F22 Usunięcie serii z potwierdzeniem — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F23 Notatka ćwiczenia: otwarcie, edycja, „Zapisz notatkę”, „Anuluj”, „Ukryj notatki” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F24 Notatka ćwiczenia: wyświetlanie i edycja kliknięciem — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F25 Notatka ćwiczenia: pusta treść czyści notatkę — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F26 Przeniesienie notatki do następnego treningu z tym ćwiczeniem (jednorazowe) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] F27 Seria zapisana lokalnie natychmiast, widoczna po restarcie apki — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)

## G. Ekran treningu: zakończony (1.5)

- [x] G1 Karta podsumowania: czas, data i godzina, siłownia, notatki — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [~] G2 „Brak danych” dla treningu bez czasu — tylko kod
- [x] G3 Serie tylko do odczytu — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] G4 Przycisk „Edytuj szczegóły treningu” (ikona kalendarza) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] G5 Tryb edycji: przełączanie, ikona ptaszka, tytuły — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] G6 Tryb edycji: dodawanie ćwiczeń, edycja i usuwanie serii, ćwiczeń, notatek — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] G7 Zmiany w zakończonym treningu przeliczają statystyki — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] G8 Usunięcie zakończonego treningu przelicza statystyki — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)

## H. Modale treningu (1.10, 1.11, 3.3)

- [x] H1 Notatki treningu: tytuł, pole, placeholder, zapis z przycięciem, błąd — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] H2 Szczegóły treningu: pola nazwy, siłowni, daty (maksimum dziś) — test jednostkowy
- [x] H3 Szczegóły zakończonego: godziny rozpoczęcia i zakończenia, „Czas całkowity” — test jednostkowy
- [x] H4 Szczegóły zakończonego: wartości początkowe godzin; przejście przez północ — test jednostkowy
- [~] H5 Szczegóły: zapis działa (naprawa B1) i przelicza kolejność w statystykach przy zmianie daty — nazwa i siłownia sprawdzone w Maestro; zmiana daty nie
- [x] H6 Dialog porzuconego treningu: warunek, teksty, „Kontynuuj”, „Zakończ trening” — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] H7 Dialog porzuconego treningu: raz na trening na uruchomienie apki — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] H8 Dialog porzuconego treningu: czas = ostatnia aktywność − start — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)

## I. Ćwiczenia (4)

- [x] I1 Nagłówek „Twoja baza” / „Ćwiczenia”, przycisk „Nowe ćwiczenie” — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I2 Wyszukiwarka z czyszczeniem — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I3 Wyszukiwanie rozmyte: polskie znaki, tolerancja literówek, dowolna kolejność słów — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I4 Sortowanie A → Z / Z → A wg polskiego alfabetu — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [~] I5 Filtr „Wykonywane” z wyróżnieniem kart — test jednostkowy filtra; wyróżnienie kart niewidziane na ekranie
- [x] I6 Filtr „Ze zdjęciem” — usunięty w obu klientach (#122)
- [x] I7 Filtr „Moje własne” — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I8 Rząd grup mięśniowych: 20 grup w kolejności, jedna wybrana, odznaczanie — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I9 Łączenie filtrów — test jednostkowy/komponentu
- [x] I10 Widoczność: globalne i własne — test jednostkowy/komponentu
- [x] I11 Karta: nazwa, ikona własnego, etykiety, opis (2 linie), „Ostatnio” i „Rekord” — zrzut vs wzorzec (wg raportu agenta)
- [x] I12 Karta: „Edytuj” i „Usuń” tylko dla twórcy lub admina — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I13 Stan ładowania i „Nie znaleziono ćwiczeń” — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I14 Usuwanie z potwierdzeniem; błąd — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I15 Usunięcie ćwiczenia usuwa je z historii treningów, planów i statystyk (jak backend) — test jednostkowy/komponentu
- [x] I16 Modal wyboru: arkusz 90%, tytuł, zamknięcie, „Dodaj nowe ćwiczenie” — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I17 Modal wyboru: wykluczenie już dodanych; „Wszystkie ćwiczenia zostały już dodane” — test jednostkowy/komponentu
- [x] I18 Modal wyboru: wybór dodaje ćwiczenie i zamyka; klawiatura się chowa — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I19 Nowe ćwiczenie: pola, placeholdery, dynamiczna lista grup bez powtórzeń — zrzut vs wzorzec + test komponentu (wg raportu agenta)
- [x] I20 Nowe ćwiczenie: walidacje i ich kolejność — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [~] I21 Nowe ćwiczenie: „Dodawanie...”, blokada pól, błąd zapisu — błąd zapisu w teście komponentu; stan „Dodawanie...” nieobserwowalny (zapis natychmiastowy)
- [x] I22 Nowe ćwiczenie: działa offline i jest od razu używalne w treningu i planie — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [x] I23 Edycja ćwiczenia: pola wypełnione, walidacja, „Zapisz zmiany” — Maestro na symulatorze iOS (Etap 7, wg raportu agenta)
- [~] I24 Zdjęcie ćwiczenia: modal z tytułem, etykiety etapów przy wielu zdjęciach — brak zdjęć w danych testowych
- [~] I25 Zdjęcia dostępne offline po pierwszym pobraniu — pamięć dyskowa expo-image, niesprawdzone; od #143 zdjęcia aktywnego planu, ulubionych planów i aktywnego treningu są pobierane z wyprzedzeniem w obu klientach (apka: po synchronizacji, PWA: Cache Storage + service worker) — testy jednostkowe i fixture `photoCache.json`, offline na urządzeniu niesprawdzone
- [~] I26 Admin: przełącznik „Globalne ćwiczenie” ze znaczkiem — test komponentu; brak konta admina na symulatorze
- [x] I27 Admin: edycja i usuwanie cudzych i globalnych ćwiczeń — test jednostkowy/komponentu

## J. Plany (5)

- [x] J1 (zastąpione przez CA1) Nagłówek, podpowiedź o gwiazdce, „Stwórz nowy plan” — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J2 (zastąpione przez CA2) Cztery zakładki i ich zawartość; domyślnie „Ulubione” — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J3 Wyszukiwarka rozmyta z czyszczeniem — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J4 „Sortuj”: cztery opcje, domyślnie A–Z — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J5 (zmienione przez CA4) Puste stany czterech zakładek — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J6 Karta: nazwa, liczba ćwiczeń z odmianą, „• Publiczny”, do trzech grup — zrzut vs wzorzec + test komponentu (wg raportu agenta)
- [x] J7 Karta: rozwijana lista ćwiczeń — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J8 „Edytuj” i „Usuń” tylko dla uprawnionych — test jednostkowy/komponentu
- [x] J9 „Duplikuj do moich” dla cudzych i wbudowanych; „Kopiowanie…”; nazwa „(kopia)”, „(kopia 2)” — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J9a Wiersz akcji karty planu: etykieta „Duplikuj” (a11y „Duplikuj do moich”), jedna linia, wyśrodkowana, przyciski 38 pt (#149) — test komponentu w obu klientach
- [x] J10 Gwiazdka ulubionych; ulubione pojawiają się w wyborze planu treningu — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J11 Usunięcie z potwierdzeniem; treningi tracą powiązanie z planem — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J12 Formularz: nagłówek nowy / edycja, „Anuluj” — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J13 Formularz: nazwa (limit 100), nazwa skrócona (limit 50) z podpowiedzią — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J14 Formularz: przełącznik „Publiczny plan” — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J15 Formularz: licznik „Ćwiczenia (n/50)”, dodawanie przez modal wyboru — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J16 Formularz: zmiana kolejności przeciąganiem — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J17 Formularz: usuwanie ćwiczenia z planu — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J18 Formularz: pięć walidacji w kolejności — test jednostkowy/komponentu
- [~] J19 Formularz: zapis, „Zapisywanie...”, błąd z powodem z serwera (naprawa B3) — zapis w teście komponentu; „Zapisywanie...” nieobserwowalne (zapis natychmiastowy)
- [x] J20 Formularz: szkic przetrwa wyjście do „Nowe ćwiczenie” — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J21 Plan publiczny tylko z ćwiczeń globalnych (lokalnie i na serwerze) — test jednostkowy/komponentu
- [~] J22 Unikalność nazwy planu w obrębie konta — test komponentu; odrzucenie przez serwer niesprawdzone
- [x] J23 Historia: lista wersji, „Aktualna”, daty, „Wersja początkowa” — Maestro na symulatorze iOS (Etap 8, wg raportu agenta)
- [x] J24 Historia: sześć typów zmian ze znakami i tekstami — test jednostkowy/komponentu
- [x] J25 Historia: wykrywanie przesunięć (najdłuższy zachowany podciąg) — test jednostkowy/komponentu
- [~] J26 Historia: rozwinięcie pełnej listy ćwiczeń wersji — rozwinięcie karty w Maestro, bez zrzutu
- [~] J27 Plany edytowalne offline (D3); zmiana odrzucona przez serwer widoczna z możliwością poprawy — tworzenie i edycja offline w Maestro; przyjęcie przez serwer wywnioskowane z pustej kolejki, baza nie była sprawdzana
- [~] J28 Admin: „Globalny plan treningowy”, edycja i usuwanie planów wbudowanych — test komponentu; brak konta admina na symulatorze

## K. Statystyki (6)

- [x] K1 Nagłówek i kafle (miesiąc, rok, serie; od #153 także „Seria” tygodni, siatka 2×2) — test komponentu + Maestro na symulatorze iOS (Etap 10, wg raportu agenta)
- [x] K2 Przełącznik „Rekordy” / „Aktualne” z tytułami — test komponentu + Maestro na symulatorze iOS (Etap 10, wg raportu agenta)
- [x] K3 Lista rekordów: sortowanie malejąco, format liczby z przecinkiem — test komponentu + zrzut vs wzorzec (wg raportu agenta; zrzut 52 obejrzany przez orkiestratora)
- [~] K4 Lista aktualnych: pierwsza seria najnowszego treningu, „—” i przygaszenie bez danych — reguła pierwszej serii w teście jednostkowym; „—” i przygaszenie bez testu
- [x] K5 Stan pusty — test jednostkowy/komponentu
- [x] K6 Szczegóły: nagłówek, cztery kafle — test komponentu + zrzut vs wzorzec (wg raportu agenta; zrzut 52 obejrzany przez orkiestratora)
- [x] K7 Wykres: geometria, etykiety osi, daty skrajne, punkty i linia — zrzut vs wzorzec, dark i light (wg raportu agenta; zrzut 52 obejrzany przez orkiestratora)
- [~] K8 Wykres: stan pusty i pojedynczy punkt — test komponentu tylko sprawdza, że wykres się renderuje
- [x] K14 Wykres czytelny (#124): oś czasu, podziałki Y, daty pośrednie, powiększenie, zakres — fixture `chartScale.json` + testy komponentu w obu klientach
- [x] K9 „Ostatnie sesje”: 8 najnowszych, przełącznik kolejności, serie treningu — test komponentu + Maestro na symulatorze iOS (Etap 10, wg raportu agenta)
- [x] K10 Stan „Brak historii dla tego ćwiczenia.” — test jednostkowy/komponentu
- [~] K11 Statystyki liczone lokalnie dają wynik identyczny z serwerem (test porównujący na danych z seeda) — test:parity nieuruchomiony w tym etapie; nowe funkcje to porty logiki PWA bez odpowiednika na serwerze
- [~] K12 Statystyki aktualizują się offline po zakończeniu treningu — odczyt przez żywe zapytanie; bez testu offline
- [x] K15 Kafel „SERIA” (#153): kolejne tygodnie z treningiem (ISO pon.–niedz., czas lokalny, tylko zakończone), odmiana „tydzień/tygodnie/tygodni”, podpowiedź czy ten tydzień zaliczony; dane z lokalnej bazy — fixture `weeklyStreak.json` w obu runnerach + testy komponentu w obu klientach; od #222 tydzień liczy się przy celu tygodniowym 1–7 (Ustawienia → „Cel tygodniowy”, na urządzeniu, ADR 013), podpowiedź „N z G w tym tygodniu”
- [x] K13 Kolejność przy tym samym dniu rozstrzygana jak na serwerze (`createdAt`) — test jednostkowy/komponentu

## L. Ustawienia (8.3)

- [x] L1 Nagłówek „Ustawienia” / „Profil i opcje”, karta profilu — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] L2 Wybór motywu: arkusz, zakładki „Ciemne” / „Jasne”, podglądy, znacznik aktywnego — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [~] L3 12 motywów z poprawnymi paletami; zmiana natychmiastowa — 12 motywów w teście; na symulatorze przełączono tylko sand, light, dark
- [x] L4 Motyw zapamiętany na urządzeniu, także po wylogowaniu — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] L5 „Odśwież pamięć podręczną”: potwierdzenie, komunikaty, bez utraty niewysłanych zmian (naprawa B6) — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] L6 „Wyloguj się” z ostrzeżeniem przy niewysłanych zmianach (odstępstwo) — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] L7 Stopka z wersją — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [x] L8 Usuwanie konta (D4): potwierdzenie hasłem, usunięcie danych, wylogowanie — Maestro na symulatorze iOS (Etap 11, wg raportu agenta)
- [~] L9 Profil: edycja imienia, nazwiska i telefonu; lokalny profil aktualizowany od razu z odpowiedzi (D-82) — test sesji i komponentu
- [~] L10 Zmiana hasła: obecne i nowe hasło, sesja apki zostaje, pozostałe urządzenia wylogowane; błędne hasło (403) pokazuje błąd i nie wylogowuje (D-83) — test sesji i komponentu
- [~] L11 Zmiana adresu e-mail: hasło i nowy adres, potem informacja o linku na nowym adresie; nowy adres w apce po synchronizacji — test sesji i komponentu
- [~] L12 Profil, hasło i e-mail tylko online: offline wiersze wyłączone z komunikatem (D-82) — test komponentu
- [~] L13 „Regulamin” i „Polityka prywatności” otwierane w przeglądarce systemowej (`WEB_URL`) — test komponentu; adresy to statyczne pliki `.html` bez query (test `legalUrls`), PWA: service worker i Vercel zawsze serwują je jako pliki (#156)
- [o] L14 Eksport danych: tylko w PWA; „Pobierz moje dane” otwiera PWA w przeglądarce (D-81) — test komponentu
- [~] L15 Sekcja „Synchronizacja” (16 grudnia): „Odśwież dane lokalne” bez zmian zachowania, obok wersja (PWA: „Wersja 1.0.0 (abc1234) · 16.12.2026”, aplikacja: „Wersja 1.0.0 (build N)”) — testy w obu klientach
- [o] L16 „Sprawdź aktualizację” i „Zainstaluj nową wersję” tylko w PWA (sprawdza service workera także po powrocie z tła i co 30 min); aplikacja aktualizuje się nowym wydaniem ze sklepu (D-87) — testy PWA

## M. Banery i stan synchronizacji (8.4)

- [x] M1 Baner offline z tekstem z PWA — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [x] M2 Liczba oczekujących zmian (dodatek wymagany zleceniem) — Maestro na symulatorze iOS + zrzut vs wzorzec (Etap 9, wg raportu agenta)
- [~] M3 Informacja o zmianach odrzuconych przez serwer z opisem „{akcja} {obiekt}”, „Ponów”, „Zamknij” — baner, szczegóły, „Odrzuć zmiany”, „Zamknij” w Maestro; „Ponów” tylko test jednostkowy
- [ ] M4 Baner nowej wersji: brak odpowiednika (odstępstwo)

## N. Offline i synchronizacja (zlecenie, sekcja 6.8)

- [ ] N1 Cały trening w trybie samolotowym, potem synchronizacja; trening widoczny w PWA z poprawnym czasem
- [ ] N2 Zabicie apki w połowie treningu i wznowienie
- [ ] N3 Utrata sieci w trakcie wysyłki, ponowienie bez duplikatów
- [ ] N4 Ta sama paczka wysłana dwukrotnie
- [ ] N5 Edycja tego samego rekordu w apce i w PWA
- [ ] N6 Trening rozpoczęty offline przy aktywnym treningu w PWA
- [ ] N7 Długi okres offline z wieloma zmianami
- [ ] N8 Wygaśnięcie sesji offline i ponowne logowanie z niepustą kolejką
- [ ] N9 Zmiana planu offline odrzucona przez serwer
- [ ] N10 Usunięcie w PWA rekordu, do którego apka ma zmiany w kolejce
- [ ] N11 Trening z PWA widoczny w apce po synchronizacji
- [ ] N12 Pobieranie przyrostowe po pierwszym pełnym
- [ ] N13 Aktualizacja apki nie kasuje lokalnej bazy

## O. Wygląd i zachowanie natywne

- [ ] O1 Fonty DM Sans i Barlow w tych samych wagach; cyfry tabelaryczne
- [ ] O2 Ikony z tych samych ścieżek SVG
- [ ] O3 Każdy ekran ze wzorca porównany w motywie `dark`
- [ ] O4 Każdy ekran ze wzorca porównany w motywie `light`
- [ ] O5 Lista treningów i trening aktywny porównane we wszystkich 12 motywach
- [ ] O6 Gradient i poświata przycisku głównego
- [ ] O7 Rozmycie pod dolnym paskiem i modalami
- [ ] O8 Safe area: notch, Dynamic Island, pasek gestów
- [ ] O9 Klawiatura nie zasłania aktywnego pola; arkusze reagują na klawiaturę
- [ ] O10 Natywne alerty z tekstami z PWA
- [ ] O11 Haptyka przy zapisie serii, zakończeniu treningu, przełącznikach
- [ ] O12 Gest cofania iOS i przycisk wstecz Androida
- [ ] O13 Czytniki ekranu: etykiety z `aria-label` i `title` PWA
- [ ] O14 Systemowy rozmiar czcionki nie rozbija układu
- [ ] O15 Elementy dotykowe minimum 44 px

## P. Live Activity i powiadomienie (zlecenie, sekcja 7)

- [x] P1 iOS: start przy rozpoczęciu treningu, koniec przy zakończeniu i usunięciu — widziane na symulatorze iOS, zrzuty 90* (Etap 12, wg raportu agenta; 90d i 90e obejrzane przez orkiestratora)
- [x] P2 iOS: ekran blokady i Dynamic Island z czasem, nazwą, ćwiczeniem i seriami — widziane na symulatorze iOS, zrzuty 90* (Etap 12, wg raportu agenta; 90d i 90e obejrzane przez orkiestratora); widok minimalny niezłapany
- [x] P3 iOS: czas tyka bez działającej apki — widziane na symulatorze iOS, zrzuty 90* (Etap 12, wg raportu agenta; 90d i 90e obejrzane przez orkiestratora)
- [~] P4 iOS: aktualizacja po zapisie serii i zmianie ćwiczenia — po zapisie serii widziane na symulatorze; zmiana ćwiczenia tylko test jednostkowy
- [ ] P5 Android: stałe powiadomienie z tym samym zakresem i licznikiem — niezbudowane: tylko notatka projektowa, brak Android SDK
- [ ] P6 Android: działa przy zablokowanym ekranie i w tle (także Xiaomi) — niezbudowane, jak P5
- [~] P7 Zachowanie przy porzuconym treningu — stan „Trening wstrzymany” widziany dla treningu już porzuconego; przejście w trakcie uśpienia apki niewidziane
- [~] P8 Trening zakończony w PWA zamyka aktywność przy synchronizacji — z konstrukcji (żywe zapytanie do bazy), działa tylko gdy apka żyje; niesprawdzone

## Q. Zgłoś uwagę (#104)

- [~] Q1 Pozycja „Zgłoś uwagę” w menu bocznym otwiera formularz (typ, treść, informacja o publicznym zgłoszeniu) — testy komponentu formularza w obu klientach; pozycja w szufladzie niewidziana na urządzeniu
- [x] Q2 Wysłanie tworzy issue z etykietami `feedback` + typ, z klientem, wersją, systemem, ekranem i anonimowym ID — testy jednostkowe backendu
- [x] Q3 Błąd serwera pokazuje komunikat i zostawia wpisany tekst — testy komponentu w obu klientach
- [~] Q4 Zgłoszenie bez sieci trafia do kolejki (apka: tabela `feedback_queue`, PWA: IndexedDB) i wysyła się samo po powrocie sieci; 400 usuwa je, 429/5xx zostawiają (#144) — testy jednostkowe w obu klientach; na urządzeniu niesprawdzone

## R. Sugestie progresu (#125, ADR 011)

- [x] R1 Przy szkicu serii przyciski „Jak ostatnio” / „Sugerowane” wypełniają szkic; ukryte bez poprzedniej sesji — testy karty ćwiczenia w obu klientach
- [x] R2 Reguła podwójnej progresji (krok 2,5 kg, masa ciała +1 powt., bez obniżania) — fixture `progression.json` w obu runnerach
- [x] R3 Ustawienia „Sugestie progresu” (zakres powtórzeń, liczone serie) zapisane na urządzeniu — testy modala i zapisu w obu klientach
- [x] R3a Zakres powtórzeń każdego ćwiczenia (#137, ADR 028): domyślnie złożone 6–10, izolowane 10–15, własny w szczegółach ćwiczenia — fixture `progression.json` (`repRange`), testy modala i ekranu ćwiczenia w obu klientach
- [x] R4 Sugestie progresu domyślnie wyłączone (#138, ADR 012): przełącznik „Sugestie progresu” w menu/ustawieniach, wpis „Ustawienia sugestii” tylko po włączeniu; po wyłączeniu zostaje „Jak ostatnio”, znika „Sugerowane” — testy karty ćwiczenia, ekranu menu/ustawień i fixture `progression.json` w obu klientach

## S. Podsumowanie po treningu (#154)

- [~] S1 Po zakończeniu treningu okno „Trening zakończony”: czas, powtórzenia i ćwiczenia (serie, objętość, najlepsza seria); bez łącznych serii, łącznej objętości i grup mięśniowych (decyzja właściciela 2026-12-11); „Gotowe” wraca jak dotąd — fixture `workoutSummary.json` w obu runnerach i testy komponentu w obu klientach; na urządzeniu niesprawdzone
- [~] S2 Podsumowanie działa offline (dane z lokalnej bazy, bez sieci) — z konstrukcji; na urządzeniu niesprawdzone
- [~] S3 Nad statystykami podsumowania pochwała („Super robota!”, „Świetna sesja!”…), ta sama w obu klientach dla tego samego treningu; bez serii brak pochwały (#225) — fixture `summaryCheer.json` w obu runnerach i testy komponentu w obu klientach; PWA sprawdzone w przeglądarce, apka na urządzeniu niesprawdzona

## T. Potrząśnięcie otwiera „Zgłoś uwagę” (#145)

- [~] T1 Potrząśnięcie telefonem otwiera formularz „Zgłoś uwagę” (typ „Błąd”, ekran = bieżąca zakładka); nie otwiera się, gdy formularz jest już otwarty ani przy otwartej klawiaturze — apka: `expo-sensors`, test hooka; na urządzeniu niesprawdzone, wymaga nowego buildu deweloperskiego
- [~] T2 PWA: to samo tylko tam, gdzie `devicemotion` nie wymaga zgody (Android Chrome); iOS i desktop bez reakcji (D-35) — test hooka w PWA
- [x] T3 Wykrywanie potrząśnięcia (dwa piki > 2,8 g w 700 ms, #292, przerwa 1,5 s) — fixture `shake.json` w obu runnerach

## U. Wykres: podgląd wartości palcem (#152)

- [~] U1 Przytrzymanie i przeciągnięcie po wykresie postępu pokazuje pionową linię przy najbliższym punkcie z datą i wartością (np. „1 mar 2026 · 100 kg”); puszczenie ukrywa — PWA: zdarzenia wskaźnika (na komputerze także najechanie myszą), apka: przytrzymanie 200 ms + przeciąganie (gesture-handler), żeby nie kolidowało z przewijaniem; fixture `chartScrub.json` i testy komponentu w obu klientach; na urządzeniu niesprawdzone

## V. Spójne teksty i liczby (#173)

- [x] V1 Liczby widoczne dla użytkownika (ciężary, 1RM, etykiety wykresów, podsumowania serii, Live Activity) mają polski przecinek („116,7 kg”) i bez zbędnych zer („60 kg”) — jedna funkcja `formatNumber` w obu klientach (`frontend/src/utils/numberFormat.ts`, `mobile/src/domain/numberFormat.ts`), fixture `numberFormat.json`
- [x] V2 Bez angielskich tekstów: stopka z wersją bez „Offline-First Training App” (PWA: wersja z `package.json`, apka: z `expo-constants`; ta sama stopka w szufladzie i Ustawieniach), „Odśwież dane lokalne” zamiast „… (Cache)”, opisy motywów po polsku, komunikaty błędów lokalnych repozytoriów apki po polsku
## W. Rozpocznij trening z planu (#165)

- [~] W1 Na karcie planu (własnym, wbudowanym i publicznym) główny przycisk „Rozpocznij trening” nad rzędem akcji: tworzy szkic z `workoutPlanId` i nazwą skróconą planu (data = teraz, bez siłowni) i od razu otwiera ekran treningu; gdy trwa inny trening, otwiera ten trwający (jak „Kontynuuj trening” zamiast „Nowy trening”) — testy komponentu w obu klientach (PWA: `startFromPlan.test.ts`, `PlansScreen.test.tsx`; apka: `plans.test.tsx`); na urządzeniu niesprawdzone
## X. Dostępność: Esc, fokus, szuflada, kontrast (#175)

- [~] X1 Zamknięta szuflada jest ukryta przed czytnikiem ekranu — PWA: `inert` + `aria-hidden`, apka: `accessibilityElementsHidden` + `importantForAccessibility="no-hide-descendants"`; testy w obu klientach; na urządzeniu (VoiceOver/TalkBack) niesprawdzone
- [x] X2 Esc zamyka okna i szufladę, fokus wchodzi do okna i wraca na przycisk, który je otworzył — tylko PWA (D-36), apka nie ma klawiatury sprzętowej ani fokusu
- [x] X3 „Nowy trening” używa wspólnego `Modal` (Esc działa) — tylko PWA; w apce to natywny arkusz
- [x] X4 Kolor `textMuted` ma kontrast co najmniej 4,5:1 na `bg`, `surface` i `surface2` we wszystkich 12 motywach — `index.css` i `themes.generated.ts` z jednego źródła
- [x] X5 Komunikaty błędów serwera są po polsku (#182): backend odpowiada po polsku (te same teksty co lokalne repozytoria apki), a oba klienty tłumaczą starsze angielskie teksty wspólną tabelą — fixture `shared/parity/serverMessages.json`, PWA `utils/serverMessages.ts`, apka `domain/serverMessages.ts` (problemy synchronizacji, błędy logowania)

## Y. Cele dotykowe co najmniej 44x44 (#168)

- [~] Y1 Każdy element interaktywny ma pole dotyku co najmniej 44x44 (iOS HIG): małe ikony zostają wizualnie bez zmian, powiększa się tylko pole trafienia — PWA: klasa `.hit-44` (niewidoczny `::before`) i dolny pasek 44x44, apka: `hitSlop` (`ui/touch.ts`: `HIT_SLOP`, `HIT_SLOP_Y`) i dolny pasek 44x44; testy w obu klientach, w PWA pomiar Playwright przy 390 px; na urządzeniu niesprawdzone

## Z. Przeciągnięcie serii w prawo usuwa ją z możliwością cofnięcia (#146)

- [~] Z1 Przeciągnięcie wiersza serii w prawo odsłania czerwony przycisk z koszem (zostaje otwarty); tapnięcie go albo przeciągnięcie za 60% szerokości usuwa wiersz z widoku (ADR 015), toast „Usunięto serię” z „Cofnij” przez 5 s; zapis dopiero po upływie czasu (lub zastąpieniu / opuszczeniu ekranu), „Cofnij” nie zapisuje nic — testy komponentu w obu klientach; gest na urządzeniu niesprawdzony (zakres: tylko serie, OQ-3)
- [~] Z5 Przeciągnięcie całej zwiniętej karty ćwiczenia w treningu w prawo (rozwinięta się nie przesuwa, tylko jej serie; ADR 016) odsłania przycisk z koszem jak w Z1 (delikatne czerwone tło, ikona 18 px); tapnięcie go albo pełne przeciągnięcie usuwa ćwiczenie z widoku, toast „Usunięto ćwiczenie” z „Cofnij” przez 5 s; zapis po oknie, przy kolejnym usunięciu, wyjściu z ekranu albo przed zakończeniem; przeciągnięcie serii w karcie usuwa tylko serię (ADR 014, ADR 015) — `SwipeDeleteSets.test.tsx` (PWA), `emptyExercises.test.tsx` i `swipeDeleteSets.test.tsx` (apka); gest na urządzeniu niesprawdzony
- [x] Z2 Decyzja o gestach (strefa krawędzi szuflady 40 px, wyraźny poziomy zamiar, przycisk 80 px otwiera się od połowy, pełne przesunięcie od 60%, ADR 015) — fixture `swipeDelete.json` w obu runnerach
- [x] Z3 Zakończenie treningu w oknie „Cofnij” widzi stan po usunięciu serii (#188): sprawdzenie „ćwiczenie bez serii” i podsumowanie liczą bez oczekującej serii, a oczekujące usunięcie zapisuje się przed zakończeniem (`prepareCompletion` w obu `useUndoableSetDelete`) — testy `FinishDuringUndo.test.tsx` (PWA) i `finishDuringUndo.test.tsx` (apka)
- [x] Z4 Zakończenie treningu z ćwiczeniami bez serii (gdy część ćwiczeń ma serie) pokazuje okno „Ćwiczenia bez serii” z nazwami: „Usuń puste i zakończ” usuwa te ćwiczenia zwykłym usunięciem i kończy trening (podsumowanie jak zawsze), „Wróć do treningu” nic nie zmienia; trening bez żadnej serii dalej tylko pokazuje komunikat (#202) — fixture `completionPlan.json` w obu runnerach, testy `EmptyExercises.test.tsx` (PWA) i `emptyExercises.test.tsx` (apka)

## AA. Wspólne przyciski, pola i promienie (#174)

- [~] AA1 Te same 4 warianty `Button` (primary, secondary, ghost, danger), `IconButton` z polem dotyku 44x44, jedno `TextField` i 4 tokeny promienia (8/12/16/999) w obu klientach — PWA: `components/ui/{Button,IconButton,TextField}.tsx`, `--gg-radius-*` w `index.css`; apka: `ui/{Button,IconButton,FormField}.tsx`, `theme/radius.ts`; testy `sharedControls.test.tsx` w obu; przeniesione na wspólne kontrolki w obu klientach: przyciski ikon (wstecz i edycja w ćwiczeniu i statystykach ćwiczenia, górny pasek treningu, usuwanie grupy mięśniowej i ćwiczenia z planu, menu i zamknięcie szuflady), „Nowe ćwiczenie”, „Stwórz nowy plan”, przyciski logowania/rejestracji, okno porzuconego treningu, pole nazwy ćwiczenia w PWA (`TextField`, etykieta powiązana z polem); zostają kontrolki specjalne (przełączniki segmentowe, chipy, wiersze list, pasek zakładek, wykres, klawiatura, przesuwanie) i linki tekstowe; na urządzeniu niesprawdzone

## AB. Szukanie, komunikaty błędów i walidacja serii (#191, #193)

- [x] AB1 Szukanie ćwiczeń dopasowuje też polską etykietę grupy mięśniowej (D-18) w obu klientach — PWA: `utils/exerciseSearch.ts`; apka: `domain/exerciseFilter.ts`; fixture `exerciseSearch.json` w obu runnerach
- [x] AB2 PWA pokazuje powód odrzucenia z serwera (`serverErrorText`: `details[0].message`) przy tworzeniu/edycji ćwiczenia, edycji treningu i logowaniu/rejestracji; apka od początku (`features/auth/messages.ts`)
- [x] AB3 Wspólna walidacja serii: ciężar 0..9999,99, powtórzenia całkowite 1..10000 — PWA `utils/setValidation.ts` (DraftSetRow, SetRowEditable); apka `domain/validation.ts`; fixture `setValidation.json` w obu runnerach
- [x] AB4 Przyciski −/+ pod ciężarem i powtórzeniami w edytorze serii (#207): krok ciężaru z Ustawień („Krok ciężaru” 1 / 2,5 / 5 kg, domyślnie 2,5, na urządzeniu), powtórzenia o 1; przytrzymanie powtarza co 100 ms po 400 ms; pole dalej edytowalne — PWA `StepButtons` w `DraftSetRow`/`SetRowEditable`, apka `StepButtons` w `SetEditor`; fixture `setStep.json` w obu runnerach + `StepButtons.test.tsx` (PWA), `SetEditor.test.tsx` (apka); przytrzymanie na urządzeniu niesprawdzone
- [x] AB5 Błędy bez blokujących okienek (#208): `showToast` + `ToastHost` (pasek nad dolną nawigacją, znika po 4 s, ogłaszany czytnikom) zamiast `alert()`/`showAlert` w treningu, planach, ćwiczeniach, odświeżaniu danych i wylogowaniu; „usunięte na innym urządzeniu” też jako toast; akcje tylko online mają w toaście „Ponów” (D-85), pytania w PWA w `ConfirmModal` zamiast `confirm()`, błąd nowej siłowni pod polem nazwy — `ToastHost.test.tsx`, `MenuScreen.test.tsx`, `GymPicker.test.tsx` (PWA), `toast.test.tsx`, `errorHandling.test.tsx`, `settings.test.tsx`, `gyms.test.tsx` (apka)
- [x] AB4 Ciężar serii bez kroku 0,5 kg także w apce (OQ-4 rozstrzygnięte w ADR 085: 135 lb to 61,23 kg) — fixture `setValidation.json`
- [x] AB5 Ciężar zapisanej serii z przecinkiem dziesiętnym (`formatNumber`) w `WorkoutItemCard` i `SetRowEditable` (PWA) oraz `WorkoutItemCard` (apka)

- [x] AB6 Szukanie i filtr po szczegółowych mięśniach (#304, ADR 029): zapytanie pasuje do mięśnia i jego partii, filtr „Partia” grupuje mięśnie pod partią, dotknięcie partii zaznacza wszystkie jej mięśnie — fixture `exerciseSearch.json` i `muscles.json`, testy `MusclePickerModal` / `musclePick` w obu klientach
- [x] AB7 Sprzęt i rodziny ćwiczeń (#304): plakietka sprzętu na liście i ekranie ćwiczenia, „Inne wersje” na ekranie ćwiczenia i na początku wyboru alternatyw w planie, formularz z wyborem sprzętu i mięśni (zapis szczegółowych mięśni + starych partii) — testy listy, ekranu ćwiczenia, formularza i repozytorium w obu klientach
- [x] AB8 Zakres powtórzeń według sprzętu (#304, ADR 030): wolny ciężar i talerze 6–8, stos i wyciąg 8–12, masa ciała wielostawowe 6–8, reszta 8–12; rodzaj ruchu (`compound`) w formularzu; „Własny zakres” na ekranie ćwiczenia (`shared/parity/progression.json`)
- [~] AB8a „Ustawienia sugestii” → „Zakres powtórzeń”: „Wg ćwiczenia” (domyślnie) albo wspólny 4–6, 6–8, 8–12, 12–15; własny zakres ćwiczenia ma pierwszeństwo (#432, ADR 072) — fixture `progression.json`, testy okna w obu klientach; apka na urządzeniu niesprawdzona
- [x] AB9 Ekran ćwiczenia (#304): górna karta (zdjęcie, nazwa, plakietka, rodzaj i zakres, mięśnie główne i pomocnicze), zakładki Osiągnięcia / Trend / Historia / Wersje przesuwane w bok, „Alternatywy” z `similarExercises` (`shared/parity/muscles.json`), także w wyborze alternatywy w planie („Alternatywa dla: …”)
- [x] AB10 Karty: plakietka sprzętu pod nazwą, tagi tylko głównych partii (lista, plany, karta ćwiczenia w treningu z nazwą na całą szerokość); bez „Ostatnio używanych” przy wyszukiwaniu i filtrze
- [x] AB11 Filtr „Wykonywane” na liście ćwiczeń i w wyborze (#304): tylko wykonane, od ostatnio wykonanego, łączy się z „Partią”, wyszukiwaniem i „Moimi własnymi” (`doneExercises`, `shared/parity/recentExercises.json`); „Zmień” zakres jako przycisk z obrysem
- [x] AB12 Karta ćwiczenia w treningu (#304): „Zamień na alternatywę” i „Usuń ćwiczenie” w menu „⋯”; alternatywy w edycji planu jako „lub <ćwiczenie>” (PWA wiersze, apka jedna linia — wiersze ReorderList mają stałą wysokość)
- [x] AB13 Planowana liczba serii (#304, ADR 031): „Domyślna liczba serii” 2/3/4/5 w ustawieniach sugestii, własna dla ćwiczenia w oknie „Zmień” (PWA stepper −/+, apka chipy 1–6), „3 serie × 6–8 powt.” na ekranie ćwiczenia, „1/3 serie” / „✓ 3/3 serie” na karcie w treningu; asystent proponuje serię najwyżej do planu+1; miniaturka zdjęcia na karcie ćwiczenia w katalogu
- [x] AB14 Dokładniejsze mięśnie ramion i łydek i krótszy wybór partii (#304, ADR 034): głowy bicepsa i tricepsa, ramienny, ramienno-promieniowy, zginacze/prostowniki nadgarstka, brzuchaty, płaszczkowaty, piszczelowy; ogólne BICEPS/TRICEPS/FOREARMS/CALVES tylko dla starych wersji i rozwijane przy odczycie; partie jako chipy, jedna otwarta naraz, „Wszystkie mięśnie: <partia>” — fixture `muscles.json`, testy wyboru w obu klientach
- [x] AB15 „Crazy themes” (ADR 032): cztery motywy po ADR 042 (Grafit, Bursztyn, Granat, Talerze; Łupek, Zeszyt, Beton, Kontrast i Szwajcar usunięte, zapisany usunięty motyw przechodzi na `dark`/`light`, fixture `themeFallback.json`), każdy ciemny i jasny (`<nazwa>-dark`/`-light`), pod klasycznymi z przełącznikiem „Ciemny | Jasny” na karcie; motyw ustawia też krój nagłówków i liczb, zaokrąglenia, ramkę i cień kart, kolory kafli „Twoje ustawienia treningowe”, trzy paski nad kartą (Granat) i kropkowane tło
- [x] AB16 Motyw „Własny” (ADR 033): ciemny lub jasny, 12 kolorów akcentu, przełącznik „Tło w kolorze akcentu”; wszystkie kolory liczone z akcentu (`customThemeColors`, PWA `utils/customTheme.ts`, apka `domain/customTheme.ts`, fixture `shared/parity/customTheme.json`), czytelne z założenia (4,5:1); cienie i kształt z klasycznego motywu tego trybu; sekcja „Własny” między „Jasne” a „Crazy themes”, zmiana od razu włącza i zapisuje motyw (PWA `localStorage` `customTheme`, kolory jako `--gg-*` na `<html>`)
- [x] AB17 Crazy themes stylizują kontrolki (ADR 032, uzupełnienie): grubość i zakończenia linii ikon, przyciski (zaokrąglenie, wielkie litery, krój, cień, ramka), dolny pasek (pływający lub płaski; wskaźnik: wypełnienie, kropka, kreska, talerze na pozycjach 1/2/4/5) i zakładki ekranu ćwiczenia (pigułki, podkreślenie, ramki); klasyczne motywy i „Własny” bez zmian
- [x] AB18 „Własny” motyw: dowolny kolor (ADR 033, uzupełnienie) — karta „Własny” jako pierwsza w części klasycznej (nad „Ciemne”/„Jasne”, pełna szerokość, obwódka w kolorze akcentu, gdy aktywny); paleta: kwadrat nasycenia/jasności i tęczowy pasek odcienia z uchwytami (przeciąganie i dotknięcie, podgląd na żywo, zapis po puszczeniu; arkusz nie przewija się w trakcie), pole „Kod koloru” (#RRGGBB), „Szybki wybór” 12 kolorów, „Ciemny | Jasny” i „Tło w kolorze akcentu”; arkusz „Wybierz motyw” mieści się w ekranie (maks. wysokość = okno minus górny margines bezpieczny, treść przewija się w środku, nagłówek zawsze widoczny)
- [x] AB19 Zestawy ikon motywów: każdy crazy motyw rysuje ikony po swojemu (`--gg-icon-set` / `theme.iconSet`: Bursztyn piksele, Talerze pełne, Granat duotone z akcentem; klasyczne, „Własny” i Grafit domyślne) — dolny pasek, menu, plus, edycja, strzałki wstecz/dalej i zamknij; rysunki ze wspólnego `shared/icons/iconSets.json` (apka: kopia `src/ui/iconSets.generated.ts` z `npm run gen:themes`); własna grubość linii zestawu (nadpisanie grubości z AB16 tylko dla domyślnych ikon); poniżej 16 px bez bladego tła duotone; każdy podgląd w „Wybierz motyw” (Własny, klasyczne, crazy) pokazuje 4 ikony paska w kolorach motywu
- [x] AB20 Talerze: trzy kafelki „Twoje ustawienia treningowe” to okrągłe talerze z obręczą (`--gg-tile-aspect`, `--gg-tile-ring`; apka `theme.tileShape`), karty mocniej zaokrąglone, chipy jako pastylki
- [ ] AB21 Crazy themes: wygląd całych ekranów, okien i menu (`frontend/src/styles/skins/<motyw>.css`) — w aplikacji jeszcze nie ma (D-86, zaczęte na gałęzi `wip/app-skins`)
- [x] AB22 Sekcja „Z ostatniego treningu · pon. 14.12” (z dniem tego treningu, `lastWorkoutLabel`) na górze „Wybierz ćwiczenie” (#340), nad „Ostatnio używane”: ćwiczenia z ostatniego zakończonego treningu z zapisanymi seriami bez słowa „Ostatnio:” w wierszu („60 kg × 8 × 3”, przy masie ciała „+10 kg × 8” albo „12 powt.”, ADR 039), bez już dodanych; ukryta przy wyszukiwaniu, filtrze „Partia”/„Wykonywane” i przy wyborze alternatywy (`lastWorkoutPicks`, `shared/parity/recentExercises.json`)

## AC. Ekran pierwszego pobierania danych (#195, #192)

- [~] AC1 Po nieudanym pierwszym pobraniu ekran „Pobieranie danych...” pokazuje „Spróbuj ponownie” (synchronizacja od razu) i „Wyloguj się” (to samo wylogowanie z pytaniem o niewysłane zmiany co w menu) — tylko apka: PWA nie ma tego ekranu; test `DownloadScreen.test.tsx`; na urządzeniu niesprawdzone
- [x] AC2 Statystyki ćwiczeń są liczone lokalnie tylko przy zmianie zakończonych treningów (odcisk: liczba i najnowszy `updatedAt` treningów, ćwiczeń i serii), nie przy każdym zapisie serii — tylko apka (PWA nie ma lokalnej bazy statystyk); wynik statystyk bez zmian; test `statsRead.bench.test.tsx` (300 treningów x 6 x 4 serie: 2 → 0 przebiegów na dotknięcie serii)

## AD. Data treningu w czasie lokalnym i czyszczenie pól (#189, #190)

- [x] AD1 Domyślna i wybierana data „Nowy trening” oraz edycji to dzień lokalny (nie UTC): po północy czasu polskiego dziś jest dostępne; nowy trening dostaje dzień z bieżącą godziną i minutą — fixture `workoutDates.json` (`localDay`, `workoutDateIso`) w obu runnerach; testy `WorkoutFormModal.test.tsx` (PWA, strefa Europe/Warsaw)
- [x] AD2 Edycja treningu przy niezmienionym dniu wysyła oryginalny znacznik czasu, przy zmienionym dniu zachowuje godzinę — fixture `workoutDates.json` (`movedWorkoutDate`) w obu runnerach; test `WorkoutEditModal.test.tsx` (PWA)
- [x] AD3 Wybór planu uzupełnia pustą nazwę (lub zamienia skrót poprzedniego planu) — fixture `workoutDates.json` (`nextWorkoutName`) w obu runnerach
- [x] AD4 Opróżnione pole nazwy / siłowni treningu i opisu ćwiczenia czyści wartość (D-23): PWA wysyła `""` zamiast pomijać pole — testy `WorkoutEditModal.test.tsx` i `EditExerciseScreen.test.tsx` (PWA); apka bez zmian (test w `modals.test.tsx`)

## AE. Przybliżanie, etykiety pól i pole hasła (#199, #204, #205)

- [o] AE1 Przybliżanie szczypaniem w PWA włączone (usunięte `maximum-scale=1.0, user-scalable=no`), pola formularzy mają co najmniej 16 px na telefonie, żeby iOS nie przybliżał ekranu przy fokusie — tylko PWA: apka ma systemowe przybliżenie i skalowanie czcionki (D-37); test `fieldA11y.test.tsx` (PWA)
- [~] AE2 Etykiety pól powiązane z polami dla czytników ekranu: PWA `FormField`/`TextField` (`htmlFor`, `aria-invalid`, `aria-describedby` na tekst błędu lub podpowiedzi), `DraftSetRow`, `SetRowEditable`, logowanie, rejestracja; apka `accessibilityLabel` na polach `SetEditor` („Ciężar (kg)”, „Powtórzenia”), ekranach logowania i konta — testy `fieldA11y.test.tsx` (PWA), `SetEditor.test.tsx`, `auth.test.tsx` (apka); czytnik na urządzeniu niesprawdzony
- [~] AE3 Pola logowania, rejestracji i zmiany hasła w PWA mają te same `autoComplete` co apka (`email`, `current-password`, `new-password`, `given-name`, `family-name`, `tel`), `autoCapitalize="none"` i wyłączone sprawdzanie pisowni na e-mailu i haśle — test `fieldA11y.test.tsx` (PWA); autouzupełnianie menedżera haseł na urządzeniu niesprawdzone
- [~] AE4 Oko „Pokaż hasło” / „Ukryj hasło” (pole dotyku 44x44) przy hasłach logowania, rejestracji, resetu i zmiany hasła, usuwania konta i zmiany e-maila w obu klientach; pole „Potwierdź hasło” zostaje (#171) — PWA `PasswordField`/`AuthField`; apka `PasswordField` w `ui/FormField.tsx`; testy w obu klientach

## AF. Fixture'y parytetu planów (#194)

- [x] AF1 Walidacja formularza planu (`planDraftError`), dodawanie ćwiczenia do szkicu (`appendExercise`), historia wersji planu (`diffVersions`) i reguła „następne ćwiczenie z planu” (`nextFromPlan`, `remainingFromPlan`) mają wspólne fixture'y `planDraft.json`, `planHistory.json`, `planNext.json` w obu runnerach; PWA używa `planDraftError` w `PlanFormScreen` i `nextFromPlan` w `useWorkoutPlan` (bez zmiany zachowania)

## AG. Skala typograficzna i kontrast (#200)

- [x] AG1 Żaden tekst w obu klientach nie jest mniejszy niż 12 px (etykiety, podpowiedzi, plakietki, nagłówki sekcji, paski synchronizacji; wcześniej tylko ścieżka treningu): tokeny `typeScale` (label 12, body 14, value 16) w apce i `--text-label/body/value` (`text-label`) w PWA, te same elementy mają ten sam rozmiar; w apce `lineHeight` przeskalowane proporcjonalnie (1,5x → 18); testy `typeScale.test.ts` (apka, cały `src/` i `app/`) i `typeScale.test.ts` (PWA, cały `src/`) skanują źródła
- [x] AG2 Kontrast: `textSub` i `textMuted` każdego z 7 motywów mają co najmniej 4,5:1 na tle, powierzchni i powierzchni 2 (motyw „sand” z 4,41:1 już nie istnieje); test kontrastu na `themes.generated.ts` (generowany z `index.css`, więc obejmuje oba klienty) w `typeScale.test.ts` (apka)
- [o] AG3 `maxFontSizeMultiplier` 1,3 na tekstach ekranu treningu — tylko apka: `ScaledText` (`ui/ScaledText.tsx`, React 19 nie ma `defaultProps`) w 17 plikach ścieżki treningu, w `WorkoutItemCard` i polach `SetEditor` atrybut na elemencie; PWA skaluje się przez przybliżanie strony (AE1); test `typeScale.test.ts` (apka)


## AH. Trend w statystykach ćwiczenia (decyzja właściciela 2026-12-11)

- [x] AH1 Wykres „Objętość w czasie” usunięty z obu klientów; zostają „Ciężar” i „1RM” — testy ekranu statystyk ćwiczenia w obu klientach
- [x] AH2 Sekcja „Trend” pod kafelkami: zmiana szac. 1RM w 4 i 12 tygodni, sesje od ostatniego rekordu, częstość (sesje / tydzień z 28 dni), ostatni raz — `exerciseInsights` w obu `strengthMetrics`, fixture `exerciseInsights.json`, testy ekranu w obu klientach; PWA sprawdzone w przeglądarce, apka na urządzeniu niesprawdzona

## AI. Znacznik stanu synchronizacji (#211)

- [~] AI1 Mały znacznik na górze każdego ekranu: „Zsynchronizowano”, „N zmian czeka” (1 zmiana czeka / 2–4 zmiany czekają / 5+ zmian czeka) albo „Offline” (z liczbą zmian, jeśli jakieś czekają); czytnik ekranu ogłasza zmianę (`role="status"` + `aria-live="polite"` w PWA, `accessibilityLiveRegion="polite"` w apce); banery błędów i offline zostają — wspólny tekst `syncStatus` z fixture `shared/parity/syncStatus.json`; PWA `components/app/SyncStatusChip.tsx` (liczba z kolejki IndexedDB w `DataContext.pendingSyncCount`), apka `features/sync/SyncStatusChip.tsx` w `StatusFrame` (liczba z outboxu, `state.pending`); testy `SyncStatusChip.test.tsx` w obu klientach; wygląd na urządzeniu niesprawdzony W menu PWA na komputerze „Zsynchronizowano” się nie pokazuje: znacznik stoi tam tylko, gdy zmiany czekają albo nie ma internetu.

## AJ. Ustawienia treningowe w osobnym ekranie

- [x] AJ1 Ustawienia mają jeden wiersz „Trening” (Sugestie progresu, cel tygodniowy, krok ciężaru), który otwiera osobny ekran z przyciskiem „Wróć”; tam przełącznik „Sugestie progresu”, „Ustawienia sugestii” (gdy włączone), „Cel tygodniowy” i „Krok ciężaru”; zapis bez zmian (na urządzeniu) — `TrainingSettingsScreen.test.tsx` (PWA), `settings.test.tsx` (apka)

## AK. Eksport treningów do CSV (#210)

- [~] AK1 Ustawienia → „Eksportuj treningi (CSV)”: zakończone treningi, jeden wiersz na serię (data, trening, ćwiczenie, seria, ciężar, powtórzenia, notatki ćwiczenia i treningu), offline — fixture `workoutsCsv.json` w obu runnerach, test pobrania (PWA) i `shareWorkoutsCsv` (apka); apka udostępnia tekst, nie plik (D-40); na urządzeniu niesprawdzone

## AL. Zakładka „Plany” w dolnym pasku (#238)

- [~] AL1 Dolny pasek: Treningi, Ćwiczenia, Plany, Statystyki; układ przycisku i licznika zastąpiony przez AQ1 (#248) — testy touchTargets w obu klientach, Maestro `tabs.yaml`; na urządzeniu niesprawdzone

## AM. Rekordy w podsumowaniu treningu (#203)

- [~] AM1 Podsumowanie: znaczek „Rekord” (najlepsza seria lepsza od każdej wcześniejszej, ciężar, potem powtórzenia) i „+N% objętości vs ostatnio” (powtórzenia przy masie ciała), z zakończonych treningów na urządzeniu — fixture `summaryRecords.json` w obu runnerach, testy okna w obu klientach; na urządzeniu niesprawdzone

## AN. Akcje treningu w zasięgu kciuka (#206)

- [~] AN1 Trwający trening: dolny pasek „Dodaj ćwiczenie” / „Zakończ trening” zamiast zakładek, chowany przy klawiaturze; „Zapisz serię” i „Anuluj” jako duże przyciski (52 px) pod polami serii — testy `WorkoutActionBar` w obu klientach, touchTargets (PWA); na urządzeniu niesprawdzone

## AO. Start z gotowego planu (#209)

- [~] AO1 Pusta lista treningów: „Zacznij z gotowego planu” (Mężczyzna/Kobieta → „Rozpocznij” wbudowany FBW Trening A) i „Pusty trening” — fixture `starterPlans.json`, testy `StarterPlanCard` w obu klientach, Maestro `register.yaml`; na urządzeniu niesprawdzone

## AP. Partie wiodące ćwiczenia (#150, ADR 017)

- [~] AP1 Formularz ćwiczenia: przy każdej z kilku wybranych partii przełącznik „Wiodąca” (domyślnie pierwsza; można zaznaczyć kilka); zapis lokalny + `exercise.create|update` z `primaryMuscleGroups`; stare ćwiczenia czytane przez `primaryMuscles()` — fixture `primaryMuscles.json`, test formularza w obu klientach, test repozytorium (app), itest push (backend); na urządzeniu niesprawdzone

## AQ. Plus na środku dolnego paska i podpisy (#248)

- [~] AQ1 Dolny pasek: Treningi, Ćwiczenia, plus „Trenuj” na środku, Plany, Statystyki, z podpisami 12 px; w trakcie treningu na środku czas i „Wróć” — testy `BottomNavigation` (PWA) i `BottomBar` (apka), touchTargets, pomiar PWA w Chrome przy 320/375/390/430 px; w apce na urządzeniu niesprawdzone

## AR. Siłownie: wybór, dodawanie, siłownia domyślna (#249, ADR 018)

- [~] AR1 Pole „Siłownia” w nowym treningu i w edycji: wyszukiwarka po nazwie, ulicy i mieście (bez polskich znaków też), pusta pokazuje „Bez siłowni”, domyślną i ostatnio używane; „Dodaj siłownię” (admin: „Widoczna dla wszystkich”); „© OpenStreetMap”; działa offline — fixture `gymSearch.json`, testy pola w obu klientach, scenariusz `sync.protocol.ts`, PWA przeklikane w Chrome (także offline), w apce wybór i zapis treningu z siłownią przeklikane na symulatorze iOS
- [~] AR2 Siłownia domyślna w Ustawienia → Trening, wspólna dla konta; dostaje ją każdy nowy trening — testy w obu klientach, scenariusz `sync.protocol.ts`; różnica: w PWA zmiana wymaga sieci (jak reszta konta), w apce działa offline (`profile.setDefaultGym`)
- [~] AR3 Po aktualizacji apka pobiera raz pełną kopię (migracja lokalna czyści kursor), niewysłane zmiany zostają — test migracji, scenariusz `sync.protocol.ts`

## AS. Mapa siłowni i „W pobliżu” (#250, ADR 019)

- [~] AS1 „Mapa” w oknie wyboru: grupy przybliżają, znacznik wybiera siłownię; bez internetu komunikat, wyszukiwarka działa — testy w obu klientach, PWA przeklikane w Chrome, apka na symulatorze iOS; Android i prawdziwy telefon niesprawdzone
- [~] AS2 „W pobliżu”: po zgodzie mapa przesuwa się do użytkownika, a najbliższe siłownie są na górze z odległością; odmowa nie blokuje wyboru; położenie nie trafia na serwer ani do pamięci — fixture `gymNear.json`, testy w obu klientach, w Chrome sprawdzone też żądania i localStorage, zgoda i odmowa także na symulatorze iOS; komunikat w apce stoi w oknie wyboru, bo toast zasłania okno

## AT. Uwagi po testach: okno mapy, poświata, tygodnie (#255, #256, #257)

- [~] AT1 „Mapa” i „W pobliżu” otwierają osobne okno „Mapa siłowni”; wybór znacznika zamyka je; puste pole pokazuje „Wybierz siłownię”, a „✕ Bez siłowni” to przycisk widoczny tylko przy wybranej siłowni — testy w obu klientach, Chrome i symulator iOS
- [~] AT2 Przyciski bez kolorowej poświaty (token `--gg-glow` usunięty) — Chrome i symulator iOS
- [~] AT3 Kafelek „Seria” otwiera listę tygodni z liczbą treningów i celem, do 52 tygodni wstecz — fixture `weeklyStreak.json` (`history`), testy w obu klientach, Chrome i symulator iOS

## AU. Asystent progresu tylko wtedy, gdy warto dołożyć (ADR 020)

- [~] AU1 Przy włączonych sugestiach ramka „Dołóż ciężar / 1 serię / 1 powtórzenie” i przyciski „Jak ostatnio” / „Sugerowane” są widoczne tylko przy zaleceniu; bez niego nic się nie pokazuje (zmienia R1 i R2) — testy karty ćwiczenia w obu klientach, Chrome i symulator iOS
- [x] AU2 Ta sama reguła w obu klientach: ciężar, seria, powtórzenie albo cisza — fixture `progression.json` (`advice`, `suggestedSet`, `history`) w obu runnerach

## AV. Dolny pasek „liquid glass” (#155, D-50, tylko apka)

- [~] AV1 Na iOS 26+ pasek jest systemowym szkłem w jasnym i ciemnym motywie, podpisy są czytelne, zakładki działają — testy `BottomBar`, symulator iOS 27; prawdziwy iPhone niesprawdzony
- [~] AV2 Na starszym iOS i Androidzie zostaje rozmycie — test komponentu; na urządzeniu niesprawdzone

## AW. Sylwetka partii mięśni (#147)

- [~] AW1 W zakończonym treningu mały przycisk „Partie mięśni” (w trwającym go nie ma, D-58); dotknięcie pokazuje sylwetkę przód/tył i serie na partię (wiodąca 1, poboczna 0,5) — fixture `muscleLoad.json`, Chrome, symulator iOS w jasnym i ciemnym motywie
- [~] AW2 Podsumowanie po treningu ma ten sam przycisk i sylwetkę — fixture `workoutSummary.json`, Chrome, symulator iOS
- [x] AW3 Apka przekazuje partie wiodące ćwiczenia do treningu (wcześniej gubiła je, co zaniżało też tygodniowe serie w asystencie progresu) — test repozytorium
- [~] AW4 Ustawienia → Trening → „Sylwetka”: mężczyzna (domyślnie) albo kobieta, zapisane na urządzeniu; mapa rysuje wybraną sylwetkę — fixture `muscleLoad.json` (`bodyGender`), testy ustawień w obu klientach, Chrome, symulator iOS

## AX. Wpisywanie serii (#261, #262)

- [~] AX1 Pasek „Cofnij” po usunięciu serii ma całą szerokość ekranu, przycisk po prawej — Chrome; apka niesprawdzona na urządzeniu
- [~] AX2 Pola serii otwierają cyfry 0–9, przecinek (tylko ciężar) i cofanie na dole ekranu zamiast klawiatury telefonu, w obu klientach z tym samym wyglądem (D-54; w PWA tylko na ekranie dotykowym) — fixture `setStep.json` (`pad`), testy `SetEditor`, Chrome z emulacją dotyku, symulator iOS; prawdziwe telefony niesprawdzone

## AY. Niższy dolny pasek z wystającym środkiem (#265)

- [~] AY1 Pasek ma 56 zamiast 66 px, ikony zakładek są wyśrodkowane; plus (44 px) i licznik (40 px, czcionka 16) są w pasku w około 3/4, reszta wystaje ponad niego i też reaguje na dotyk — Chrome 320, 390 i 430 px, symulator iOS; prawdziwe telefony niesprawdzone

## AZ. Sylwetka partii mięśni w statystykach (#239)

- [~] AZ1 Przycisk „Partie mięśni” otwiera mapę z ostatnich 7 albo 30 dni: sylwetka i serie na partię z zakończonych treningów; bez treningów w 30 dniach przycisku nie ma — fixture `muscleLoad.json` (`recent`, `opacityFull`), testy statystyk w obu klientach, Chrome 320 i 390 px, symulator iOS (ciemny motyw)

## BA. Sylwetka w kreatorze planu (#151)

- [~] BA1 Pod listą ćwiczeń przycisk „Partie mięśni” otwiera sylwetkę i liczbę ćwiczeń na partię; zmienia się po dodaniu i usunięciu ćwiczenia, bez ćwiczeń go nie ma — fixture `muscleLoad.json` (`plan`), testy formularza w obu klientach, Chrome 320 i 390 px, symulator iOS

## BB. Seria i oś tygodni (ADR 021)

- [~] BB1 Seria to szeroki przycisk na górze statystyk; otwiera oś tygodni z liczbą treningów, celem danego tygodnia i zaznaczeniem, czy był osiągnięty; miejsce zmiany celu jest podpisane — testy statystyk w obu klientach, Chrome 320 i 390 px; apka niesprawdzona na urządzeniu
- [x] BB2 Zmiana celu działa od bieżącego tygodnia, wcześniejsze zachowują swój, także w serii — fixture `weeklyStreak.json`
- [x] BB3 Cel tygodniowy z historią jest na koncie, ten sam w PWA i apce; cel z urządzenia przechodzi na konto raz, gdy konto nie ma żadnego (ADR 022) — `weekly-goals.itest.ts`, testy w obu klientach

## BC. Seria jednym dotknięciem (#167)

- [~] BC1 „+ Dodaj serię” zapisuje od razu serię z ostatnimi wartościami (ostatnia seria → poprzedni trening → statystyki); bez znanych wartości otwiera edytor; zmienia F14 — `WorkoutItemCard.test.tsx` w obu klientach, Chrome; apka niesprawdzona na urządzeniu
- [x] BC2 Chip „Sugerowane” przy zamkniętym edytorze zapisuje serię jednym dotknięciem, przy otwartym wypełnia pola — testy w obu klientach

## BD. Cofnij zamiast potwierdzenia (#201, ADR 023)

- [~] BD1 Kosz przy serii, ćwiczeniu w treningu i planie usuwa od razu, pasek daje „Cofnij” przez 5 s; zmienia F4, F22 i J11 — testy w obu klientach, Chrome 390 px; apka niesprawdzona na urządzeniu
- [~] BD2 Usunięcie treningu i własnego ćwiczenia pyta w oknie aplikacji (`ConfirmModal`) zamiast okna systemu; zmienia wygląd E3 i I14 — testy, Chrome 390 px

## BE. Start treningu jednym dotknięciem (#166)

- [~] BE1 „Nowy trening” to lista: „Pusty trening”, plany z gwiazdką, plany wbudowane; dotknięcie od razu zaczyna (nazwa = skrót planu, siłownia domyślna) — `WorkoutFormModal.test.tsx`, `newWorkoutSheet.test.tsx`, Chrome 320 i 390 px; apka niesprawdzona na urządzeniu
- [~] BE2 Nazwa, siłownia i data pod „Więcej opcji”, domyślnie zwinięte; wpisana nazwa zostaje przy starcie z planu — testy w obu klientach

## BF. Lista ćwiczeń: ostatnie na górze (#170)

- [~] BF1 „Ostatnio używane” (do 8, od najnowszych), pod nimi „Pozostałe” A–Z; przy wpisanym wyszukiwaniu jedna lista A–Z — fixture `recentExercises.json`, testy w obu klientach, Chrome 320 i 390 px; apka niesprawdzona na urządzeniu
- [~] BF2 Partie mięśni pod jednym przyciskiem „Partia” (okno z listą); bez sortowania (I4) i „Wykonywane” (I5), „Moje własne” tylko w zakładce Ćwiczenia (I7); zmienia I8 — testy w obu klientach, Chrome

## BG. Krótka rejestracja (#171)

- [~] BG1 Rejestracja pyta o imię, e-mail, hasło (z okiem) i zgodę; bez nazwiska, telefonu i powtórzenia hasła (zmienia A9, A10, A12, A15) — testy w obu klientach i backendu, Chrome 320 i 390 px; apka niesprawdzona na urządzeniu
- [~] BG2 Nazwisko w profilu jest opcjonalne i można je wyczyścić; inicjały bez nazwiska to jedna litera — testy w obu klientach

## BH. Dwie nazwy planu (#172, ADR 024)

- [~] BH1 Skrót nazywa trening i okno planu w treningu, bez skrótu pełna nazwa; w „Nowy trening” skrót i pod nim pełna nazwa (zmienia D6, W1) — fixture `workoutDates.json` (`nextWorkoutName`), testy w obu klientach, Chrome 320 i 390 px; apka niesprawdzona na urządzeniu
- [~] BH2 Karta planu: pełna nazwa (do 2 linii), obok „Skrót: …”; wyszukiwarka planów szuka po obu; pole „Skrót” w formularzu (zmienia J13) — testy w obu klientach, Chrome

## BI. Poprawki z testów właściciela (13 grudnia)

- [~] BI1 Trwający trening nie pokazuje „Partie mięśni”; zakończony i podsumowanie dalej tak (zmienia AW1, D-58) — Chrome; apka niesprawdzona na urządzeniu
- [~] BI2 Przytrzymanie −/+ w edytorze serii kończy się po puszczeniu palca gdziekolwiek, a samo z siebie najwyżej po 3 s (zmienia AB4) — testy w obu klientach; apka niesprawdzona na urządzeniu

## BJ. Nowe motywy i czystszy wygląd (13 grudnia)

- [~] BJ1 7 motywów zamiast 12: ciemne Szmaragd, Kobalt, Żar, Malina; jasne Mięta, Błękit, Róż; usunięty motyw zapisany na urządzeniu przechodzi na najbliższy (fixture `themeFallback.json`); wybór w kafelkach z podglądem, sekcje Ciemne / Jasne — testy w obu klientach, Chrome; apka niesprawdzona na urządzeniu
- [~] BJ2 Napis na przycisku w kolorze motywu (`onAccent`, ciemny na jasnych akcentach), przyciski bez gradientu; tekst i napisy mają co najmniej 4,5:1 w każdym motywie — test kontrastu w PWA na tym samym CSS
- [~] BJ3 Czystszy wygląd: bez nadtytułów nad tytułem ekranu, Ustawienia mają tytuł „Ustawienia”, małe etykiety bez wielkich liter, szare plakietki partii, cienkie ramki, „Zsynchronizowano” jako kropka z cichym napisem, bez plakietki „Aktywność”, liczby w kolorze tekstu; liczby zwykłą czcionką z równą szerokością cyfr (pigułka timera w apce zostaje przy Menlo, #265) — Chrome
- [~] BJ4 W Statystykach „Partie mięśni” to szeroki przycisk na całą szerokość — Chrome

## BK. Główna albo dodatkowa przy każdej partii (13 grudnia)

- [~] BK1 Formularz ćwiczenia: pod każdą wybraną partią przełącznik „Główna | Dodatkowa” (zastępuje „Wiodąca” z AP1); ostatniej głównej nie da się przełączyć na dodatkową; podpowiedź „Główna liczy się jako cała seria, dodatkowa jako pół serii.” — testy w obu klientach, Chrome

## BL. Nowy trening: ulubione plany, reszta pod „Pozostałe plany” (13 grudnia)

- [~] BL1 „Nowy trening” pokazuje „Pusty trening” i plany z gwiazdką; przycisk „Pozostałe plany (N)” odsłania pozostałe własne i wbudowane (aplikacja wcześniej nie pokazywała własnych bez gwiazdki); pozostałe zawsze domyślnie schowane, także bez ulubionych — wspólna reguła `startPlans` (fixture `startPlans.json`), testy w obu klientach, Chrome

## BM. Ekran ćwiczenia (13 grudnia)

- [~] BM1 Dotknięcie karty w „Ćwiczenia” otwiera ekran ćwiczenia (ten sam co ze Statystyk); karty nie mają już ołówka ani kosza — testy w obu klientach, Chrome
- [~] BM2 Ekran ćwiczenia: partie „Główne” i „Dodatkowe”, opis, zdjęcia; bez treningów z ćwiczeniem tylko „Brak treningów z tym ćwiczeniem.” zamiast kafelków i wykresu — testy w obu klientach
- [~] BM3 „Edytuj” (ołówek w nagłówku) widzi autor i administrator; zapis wraca na ekran ćwiczenia — testy w obu klientach
- [~] BM4 „Usuń ćwiczenie” na dole edycji, z potwierdzeniem; po usunięciu lista ćwiczeń — testy w obu klientach
- [~] BM5 PWA: „Ostatnie sesje” liczone z treningów w przeglądarce (wcześniej z serwera, offline bez pamięci podręcznej puste); aplikacja liczyła je już lokalnie — test PWA

## BN. Przegląd pracy offline przed wydaniem (13 grudnia)

- [x] BN1 „Cofnij” po usunięciu: schowanie aplikacji (PWA: karta w tle, zamknięcie; aplikacja: tło) zapisuje usunięcie od razu — wcześniej zabita aplikacja przywracała serię — testy hooka w obu klientach
- [~] BN2 PWA: usuwanie planu offline od razu mówi „Usuwanie planu wymaga internetu.” zamiast znikać i wracać po 5 s (aplikacja usuwa offline przez kolejkę) — test PWA
- [~] BN3 PWA: brak mapy siłowni (zła sieć, stara wersja po wdrożeniu) pokazuje komunikat zamiast ekranu błędu całej aplikacji
- [~] BN4 PWA: trening zaczęty offline po powrocie sieci nie pokazuje dwóch dolnych pasków naraz; ekran ćwiczenia dodanego offline działa po synchronizacji, a jego usunięcie znika też z urządzenia (aplikacja ma stałe id)
- [~] BN5 PWA: zmiana partii ćwiczenia (także offline) od razu zmienia sylwetkę w statystykach i treningach (aplikacja czyta bieżące ćwiczenie) — test PWA
- [~] BN6 PWA: siłownia dodana offline i wybrana zaraz po powrocie sieci nie znika z treningu ani z siłowni domyślnej (kolejka idzie pierwsza) — test PWA
- [x] BN7 Serwer scala cele tygodniowe po tygodniach (ADR 025): starsza kopia w jednym kliencie nie kasuje celu z minionego tygodnia ustawionego w drugim — test jednostkowy i integracyjny

## BO. Karta podsumowania na „Treningi” do wyboru (16 grudnia)

- [~] BO1 Karta nad listą treningów pokazuje 3 statystyki wybrane na urządzeniu (domyślnie „Ten tydzień”, „Seria”, „Ten rok”; zastępuje pasek z C2/C3); dotknięcie otwiera „Wybierz statystyki” z 8 opcjami i podglądem wartości, wybór dokładnie 3 w kolejności dotknięć, „Gotowe” przy 3; liczone lokalnie z treningów (fixture `summaryStats.json`) — testy w obu klientach, Chrome

## BP. Maszyny na siłowni i przełożenie (16 grudnia)

- [~] BP1 Własne maszyny w siłowni („Brama wąska”), „Zmień maszynę” w ćwiczeniu treningu, domyślna maszyna z ostatniej sesji, pytanie „Zmieniłeś maszynę?” po nietypowym ciężarze, podpowiedź ciężaru na nowej maszynie, „Takie samo przełożenie jak zwykle”, karta „Maszyny” w ćwiczeniu i Trend przeliczony na zwykłą maszynę; „Ostatnio” i progres tylko z tego samego ustawienia (ADR 035) — fixture `machineRatio.json`, `previousSets.json`, `progression.json` w obu klientach

## BQ. Waga ciała (18 grudnia)

- [~] BQ1 Karta „Dodaj dzisiejszą wagę” / „Dziś: 80,4 kg” na „Treningi” (pod kartą podsumowania, do ukrycia przełącznikiem „Przycisk wagi na ekranie Treningi”, domyślnie włączona), okno „Waga ciała” (20–400 kg co 0,1), ekran „Waga” (Ustawienia → Waga, „Historia” na karcie) z wykresem tylko z dni z wpisem, listą, edycją i usuwaniem z „Cofnij” oraz informacją o wpisie starszym niż 30 dni; dziennik na koncie, zapis jednego dnia (PWA `PATCH /api/auth/me`, aplikacja `profile.setBodyWeight` offline; ADR 038) — fixture `bodyWeight.json`, testy w obu klientach
- [~] BQ2 Ćwiczenia z masą ciała: pole „+ obciążenie (kg)”, 1RM z wagi ciała z dnia treningu + obciążenia (bez dziennika „—” i „Dodaj wagę ciała, żeby liczyć 1RM”, stara waga: „1RM liczone z wagi sprzed N dni”), „Rekord” = największe obciążenie, potem powtórzenia, sugestie z wagą za przełącznikiem „Sugestie korzystają z wagi” (ADR 039) — fixture `progression.json`, `strengthMetrics.json`, testy w obu klientach

## BR. Opisy ustawień sugestii (#331)

- [x] BR1 Przy każdym ustawieniu sugestii (Sugestie progresu, Liczone serie, Domyślna liczba serii, Dodatkowa seria, Sugestie korzystają z wagi) jedno krótkie zdanie skutku i opcjonalny przykład liczbowy (mniejszą czcionką), zmieniające się razem z wybraną wartością — `progressionSettingDescription` w obu klientach, fixture `progression.json` (`settingDescriptions`), testy modala i ekranu Trening w obu klientach

## BS. Wersje planów w „Gotowe” (18 grudnia)

- [x] BS1 „Gotowe” plany FBW to po jednym planie na serię („FBW Mężczyzna - Trening A”, bez „ - v1”…„ - v4” w nazwie); poprzednie wersje są w „Historii planu” (dane w bazie, migracja `merge_builtin_plan_versions`, #338), więc klienty nie mają już własnego grupowania po nazwie

## BT. Timer przerwy (#339)

- [~] BT1 Po zapisaniu serii w aktywnym treningu odlicza się przerwa (mały pasek nad dolnym paskiem akcji: czas m:ss, −15, +15, zamknij); kolejna seria zaczyna od nowa; na 0 wibracja i „Koniec przerwy”, potem pasek znika; czas liczony z chwili końca, więc działa po powrocie z tła; Ustawienia → Trening: „Timer przerwy” (domyślnie wyłączony) i „Czas przerwy” 60/90/120/180 s (domyślnie 90), na urządzeniu; seria dodana z Live Activity też uruchamia przerwę; sygnał dźwiękowy na końcu (ustawienie „Dźwięk na koniec przerwy”, domyślnie włączony) tylko w PWA, bo apka nie ma modułu audio (D: Timer przerwy) — fixture `restTimer.json`, testy w obu klientach

## BU. Wykresy tygodniowe w Statystykach (18 grudnia)

- [~] BU1 Statystyki: karta „Partie z 4 tygodni” (bez wykresu tonażu: wcześniejsza „Objętość tygodniowa” usunięta, patrz BX) (serie na główną partię z ostatnich 4 tygodni); bez treningów komunikat zamiast wykresu — fixture `weeklyCharts.json`, testy statystyk w obu klientach, Chrome, symulator iOS

## BV. Formularze: nieaktywny zapis bez zmian i pytanie przed porzuceniem danych (#330)

- [x] BV1 Przycisk zapisu jest wyszarzony, dopóki formularz nie różni się od stanu początkowego (wpisanie, wybór, przestawienie); po cofnięciu zmian znów jest nieaktywny. Porównanie (spacje na brzegach i puste pola się nie liczą) jest w `shared/parity/formDirty.json`, wspólny wzorzec to hook `useFormDirty` w obu klientach: formularze ćwiczenia, planu, profilu, hasła, e-maila, wagi ciała, treningu (szczegóły i notatki), serii i powtórzeń, ustawień sugestii, uwag; PWA dodatkowo zmiana nazwy i dodanie maszyny.
- [x] BV2 Wyjście z formularza pełnoekranowego (ćwiczenie, plan) z niezapisanymi danymi pyta „Niezapisane zmiany” („Zostań” / „Wyjdź”): w apce przy każdym sposobie cofnięcia (`useLeaveGuard`, `usePreventRemove`), w PWA przy „Wróć”, „Anuluj”, zmianie zakładki lub szuflady (`useLeaveGuard`) oraz przy zamknięciu karty przeglądarki; okna dialogowe pytają od #291. Bez zmian wychodzi się bez pytania; po zapisie też.
- [~] BV3 Pytanie „Niezapisane zmiany” ma „Zapisz i wyjdź” (obok „Wyjdź bez zapisywania”; w PWA zostaje się przez X lub dotknięcie obok, w apce przez „Zostań”, bo systemowe okno iOS nie ma X) na ekranach i w oknach, które coś zapisują (plan, dzień, ćwiczenie, profil, notatki, szczegóły treningu, waga, serie i powtórzenia, sugestie); nieudany zapis zostawia na formularzu. Zmiana hasła i e-maila, uwaga i nowy trening mają nadal dwa przyciski — testy w obu klientach; apka na urządzeniu niesprawdzona
- [x] BV3 Logowanie i rejestracja bez zmian (zapis nie ma sensu bez wypełnienia, a pola wypełnia menedżer haseł).

## BW. Nowe hasło: min. 8 znaków, litera i cyfra (#344)

- [x] BW1 Rejestracja, reset hasła (strona w PWA, link z maila) i zmiana hasła wymagają co najmniej 8 znaków z literą i cyfrą; logowanie i usunięcie konta przyjmują istniejące hasła. Ta sama reguła i teksty: `shared/parity/newPassword.json` (PWA `utils/newPassword.ts`, apka `domain/newPassword.ts`, backend `auth.schema.ts`); placeholder „Min. 8 znaków, litera i cyfra”. Starsze wersje apki sprawdzają lokalnie tylko 6 znaków, ale pokazują komunikat serwera z `details` (400), więc słabe hasło dostaje czytelny błąd.

## BX. Brak „ile kg podniosłem” w aplikacji

- [x] BX1 Łączny tonaż/objętość w kg (suma ciężar × powtórzenia) nie jest nigdzie pokazywany w obu klientach: usunięty wykres „Objętość tygodniowa” (karta zostaje jako „Partie z 4 tygodni”, 4 tygodnie), kafelek „Objętość” podsumowania Treningów (stary wybór kafelka w pamięci urządzenia wraca do domyślnych), kg i „+N% objętości vs ostatnio” przy ćwiczeniu w oknie „Trening zakończony” (znaczek „Rekord” zostaje, liczony z najcięższej serii); z kodu klientów zniknęły `weeklyVolume`, `formatTonnage`, metryka `volume` sesji ćwiczenia i `totalVolume` przeglądu — fixtures `weeklyCharts.json`, `summaryStats.json`, `workoutSummary.json`, `strengthMetrics.json`, testy w obu klientach.

## BY. Wyniki per siłownia (#304, #335, #351)

- [x] BY1 Ekran ćwiczenia: przy treningach na 2+ siłowniach chipy „Wszystkie” i po jednej na siłownię nad zakładkami; siłownia zawęża kafelki, wykres Trendu (przeliczony w obrębie siłowni) i historię do treningów tam, „Wszystkie” bez zmian; filtr działa dla każdego ćwiczenia, także z wolnym ciężarem; zakładka „Maszyny” zawsze czyta wszystkie treningi (ADR 040)
- [x] BY2 Strona „Osiągnięcia” ćwiczenia: sekcja „Na siłowniach” z kartą na siłownię (i na nazwaną maszynę przy ćwiczeniu maszynowym) z ostatnią i najlepszą serią, także przy jednej siłowni; seria bez ciężaru to „N powt.” (#351)
- [x] BY3 Wpis „Ciężary na siłowniach” (od #401 cichy wiersz na dole Statystyk, wcześniej na dole listy Ćwiczeń) otwiera ekran z wyborem siłowni i ćwiczeniami tam robionymi (ostatnia i najlepsza seria, wiersz na maszynę); w apce czyta lokalną bazę, więc działa offline (#335) — fixture `gymResults.json`, testy w obu klientach

## BZ. Menu ćwiczenia w treningu (18 grudnia)

- [x] BZ1 Menu „…” przy ćwiczeniu w treningu zbiera „Dodaj notatkę” / „Edytuj notatkę” (zwinięta karta rozwija się i otwiera edytor), „Wybierz maszynę” z nazwą bieżącej maszyny pod spodem (ćwiczenia maszynowe), „Zamień na alternatywę” i „Usuń ćwiczenie”; przycisk „Notatki” pod seriami i klikalny chip maszyny usunięte (#334) — testy `machineUi.test.tsx` i `WorkoutItemCard.test.tsx` w obu klientach
- [x] BZ2 Chip maszyny pod nazwą ćwiczenia jest tylko podpisem i tylko dla nazwanej maszyny albo „jak zwykle”; maszyna standardowa („Standardowa · FitFabric”) nie zajmuje miejsca na karcie, widać ją w menu (#332) — te same testy
- [x] BZ3 Pierwszy trening na nowym ustawieniu (maszyna lub siłownia bez własnej historii, a ćwiczenie ma historię na innym): pierwsza zapisana seria ma znacznik „Punkt wyjścia”; to tylko wyświetlanie, odniesienie przy kolejnym treningu wynika już z historii liczonej per ustawienie (ADR 035 pkt 7), bez nowych danych (#332) — `newSetup` w `machineContext`, testy w obu klientach

## CA. Ekran planów i wybór planu (#123)

- [~] CA1 Nagłówek: „Plany” po lewej, przycisk „+ Nowy plan” po prawej (44 px); duży przycisk „Stwórz nowy plan” i baner o gwiazdce usunięte — testy `PlansScreen` w obu klientach, Maestro `plans-crud.yaml`; apka na urządzeniu niesprawdzona
- [~] CA2 Trzy zakładki: „Moje · N”, „Gotowe · N”, „Społeczność” (licznik tylko przy dwóch pierwszych); zakładka „Ulubione” zniknęła; domyślnie pierwsza niepusta (Moje, jeśli są własne plany), nic nie jest zapamiętywane — fixture `planTabs.json`, testy w obu klientach
- [~] CA3 W „Moje” i „Gotowe” ulubione na górze pod nagłówkiem „Ulubione”, reszta pod „Pozostałe”; nagłówki tylko gdy są obie grupy; sortowanie i wyszukiwanie działają w obrębie grup — fixture `planTabs.json` (`sections`)
- [~] CA4 Karta planu: gwiazdka 44 px w prawym górnym rogu, „Rozpocznij trening” + przycisk „⋯” („Więcej”) z oknem: „Edytuj” (autor), „Duplikuj” (cudze i wbudowane), „Usuń plan” (autor, z cofnięciem, ADR 023); historia planu zostaje w formularzu edycji, jak dotąd; puste stany: „Brak planów” / „Stwórz swój pierwszy plan treningowy”, „Gotowe” i „Społeczność” bez zmian, „Brak ulubionych” zniknęło
- [~] CA5 Karta planu z dniami w „Moje”: nazwa, liczba dni, gwiazdka, aktywny i „Edytuj”; dni tylko rozpoczynają trening. „Edytuj plan”: nazwa (zmienia nazwę każdego dnia, `programRename`; „Zapisz zmiany” na dole, wyjście z niezapisaną nazwą pyta), dni z przeciąganiem, przy dniu „Edytuj” i usuwanie, „+ Dodaj dzień”, „Usuń plan” (ADR 068) — fixture `planDays.json` (`rename`), testy obu klientów; apka na urządzeniu niesprawdzona
- [~] CA6 Plan z dniami ma jedną wersję („Wersja N” na karcie i w „Edytuj plan”, dni bez wersji); „Utwórz nową wersję planu” podnosi wszystkie dni, nowy dzień dostaje wersję planu; „Wersje planu” pokazuje ćwiczenia każdego dnia i zmiany względem poprzedniej wersji; „Historia dnia” — zmiany w obrębie bieżącej wersji (ADR 069) — fixture `planDays.json` (`versions`), `plan.history.test.ts`, `plan-versions.itest.ts`, testy obu klientów; apka na urządzeniu niesprawdzona
- [~] CA7 „+ Nowy plan” pyta o nazwę i otwiera pusty „Edytuj plan”; dni tylko przez „+ Dodaj dzień”; formularz bez „Plan z dniami” edytuje jeden dzień („Nazwa dnia”); „✎ Edytuj plan” to pełny przycisk; dzień „Dodatkowy” (`dayOptional`) poza kolejką, na Starcie na końcu (ADR 070) — fixture `planDays.json` (`active.recommended`), `plan.schema.test.ts`, testy obu klientów; apka na urządzeniu niesprawdzona
- [x] CA5 Wybór planu przy starcie treningu pokazuje własne plany bez gwiazdki (już od BL1: ulubione na górze, reszta pod „Pozostałe plany (N)”); gwiazdka tylko sortuje — fixture `startPlans.json`

## CB. Gotowa seria na karcie ćwiczenia (19 grudnia)

- [x] CB1 Karta ćwiczenia w treningu pokazuje „gotową serię” (przerywana ramka, numer, ciężar × powt., ✓ „Zapisz serię” zapisuje jednym dotknięciem, liczby otwierają edytor), pod nią „+ Inna seria”; znika po zaplanowanej liczbie serii, bez znanych wartości zostaje „+ Dodaj serię”; jedna linia „dlaczego” tylko gdy asystent proponuje inaczej niż ostatnio; usunięte chipy „Jak ostatnio” / „Sugerowane”, linie „Ostatnio” / „Rekord” na karcie (są na górze menu „⋯”), „Brak zapisanych serii.” i ramka podpowiedzi maszyny (#333, ADR 041) — `readySet` + fixture `readySet.json`, testy `WorkoutItemCard.test.tsx` w obu klientach
- [x] CB2 Raz na pozycję okno „Inna maszyna niż ostatnio” (Przelicz / Przełożenie jak zwykle / Dobiorę sam), odpowiedź tylko na urządzeniu (klucz `machineDecision:<id pozycji>`), po usunięciu i ponownym dodaniu ćwiczenia pyta znowu; edytor nie otwiera się już sam przy świeżo dodanym ćwiczeniu (w obu klientach) — testy `machineUi.test.tsx` w obu klientach

## CC. Motywy po przeglądzie (ADR 042)

- [x] CC1 Motywy po ADR 042: Grafit ciemny prawie czarny, Bursztyn bez poświaty i gradientów (płaskie powierzchnie, `activeGlow` przezroczysty), Talerze spokojniejsze (stonowane kolory talerzy, cienki rant timera); apka bierze kolory z `npm run gen:themes`, bez własnej skórki — testy w obu klientach

## CD. Superserie (#341, ADR 043)

- [~] CD1 Edytor planu: „⇄ Połącz w superserię z następnym” między sąsiednimi ćwiczeniami, para w ramce (kolor akcentu, pigułki „⇄ SUPERSERIA” i „Rozłącz”), zapis w `supersetGroups`; przeciągnięcie rozdzielające parę ją usuwa — testy formularza planu w obu klientach; apka na urządzeniu niesprawdzona
- [~] CD2 Trening z planu: dodanie ćwiczenia z pary planu (każdą drogą: kolejne z planu, „Dodaj wszystkie”, katalog, „Zamień”) dodaje oba, ramka „⇄ ZALECANA SUPERSERIA”, znaczniki A1/A2 zamiast numerów — `exercisesToAdd`, fixture `superset.json`, testy w obu klientach
- [~] CD3 W treningu „⇄ Połącz w superserię” w menu „⋯” otwiera „Superseria” („W tym treningu”, „Z planu …”, „+ Dodaj nowe ćwiczenie”); „Rozłącz superserię”; para z treningu nigdy nie zmienia planu — testy w obu klientach
- [~] CD4 Timer przerwy startuje dopiero po serii drugiego ćwiczenia pary (apka: także po serii z Live Activity); zapis serii bez zmian — `startsRestAfterSet`, testy w obu klientach

## CE. Filtr siłowni jako lista rozwijana (ADR 044)

- [x] CE1 Ekran ćwiczenia (Statystyki): filtr siłowni to jeden przycisk z bieżącym wyborem („Wszystkie siłownie” / nazwa siłowni) i strzałką, który otwiera pod sobą listę opcji; wybór zamyka listę; zachowanie filtra bez zmian (ADR 040); „Ciężary na siłowniach” zostają przy chipach — testy `gymResults.test.tsx` (PWA) i `stats.test.tsx` (apka)

## CF. Waga jako kafelek podsumowania (ADR 045)

- [~] CF1 Trzeci domyślny kafelek karty podsumowania na Treningach to „Waga”: ostatnio wpisana waga i „dziś” albo „ostatnio 17 gru”, bez wpisu „Dodaj” / „dzisiejszą wagę”; dotknięcie otwiera okno „Waga ciała” (z ostatnią wagą), pozostałe kafelki nadal otwierają wybór statystyk; osobny przycisk „Dodaj dzisiejszą wagę” z linkiem „Historia” zniknął (historia: Ustawienia → Waga); „Ten rok” nie jest już domyślny, ale zostaje do wyboru — `weightTile` + fixture `bodyWeight.json` (`tile`) i `summaryStats.json`, testy `HomeScreen.test.tsx` (dawniej `TrainingsScreen.test.tsx`, ADR 056) w obu klientach; apka na urządzeniu niesprawdzona

## CG. Wersje planu (ADR 046)

- [~] CG1 „Utwórz nową wersję” w menu „⋯” planu (autor, admin dla wbudowanego) i w edytorze, po pytaniu „Nowa wersja zacznie się bez historii treningów. Poprzednie wersje zostaną w historii.”; edytor pokazuje „Wersja N”, przycisk czeka na zapisanie zmian formularza — testy `PlansScreen` / `PlanFormScreen` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CG2 Karta planu pokazuje „Wersja N” od drugiej wersji — `planVersionLabel`, testy w obu klientach
- [~] CG3 „Historia” wypisuje wersje od najnowszej, bieżąca z napisem „Bieżąca”, każda z ćwiczeniami i treningami zrobionymi na niej (data, nazwa, liczba serii; dotknięcie otwiera trening); apka liczy treningi z własnej bazy (także niewysłane) i zna wersję założoną bez sieci, PWA bierze je z serwera — fixture `planWorkoutVersion.json` (`workoutPlanVersionOf`), testy w obu klientach
- [x] CG4 Zwykła edycja planu poprawia bieżącą wersję i nie zakłada nowej; trening z planu zapisuje `workoutPlanVersion` (PWA: serwer uzupełnia bieżącą) — testy backendu i apki

## CH. Trzy wybory przed serią (ADR 047)

- [~] CH1 Karta ćwiczenia w treningu: zamiast gotowej serii z ✓ trzy równe przyciski „Jak ostatnio” (wartości pod spodem), „Sugerowane” (tylko gdy asystent proponuje coś innego niż ostatnio i progresja jest włączona) i „Wpisz sam”; nic nie jest zaznaczone; „Jak ostatnio” i „Sugerowane” zapisują jednym dotknięciem, „Wpisz sam” otwiera edytor z pustym ciężarem i powtórzeniami z ostatniego razu; bez znanych wartości tylko „Wpisz sam”; przeliczony ciężar z okna maszyny to „Jak ostatnio” pierwszej serii; zniknęła linia „dlaczego” i „+ Inna seria” — `setChoices`, fixture `readySet.json`, testy `WorkoutItemCard.test.tsx` i `machineUi.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## CK. „Dodaj wszystkie” tylko raz, na pustym treningu

- [~] CK1 „Dodaj wszystkie (N)” jest tylko na pustym ekranie treningu z planu (bez żadnego ćwiczenia, od 2 pozostałych); zniknęło z banera „Kolejne z planu” i z listy planu („Dodaj pozostałe”); gdy jest choć jedno ćwiczenie, ćwiczenia z planu dodaje się pojedynczo z podpowiedzi „Kolejne z planu” (para planu nadal dodaje oba) — `canAddAllFromPlan`, fixture `planNext.json` (`addAll`), testy w obu klientach; apka na urządzeniu niesprawdzona
- [~] CK2 Pusty trening nie powtarza nazwy następnego ćwiczenia (jest w banerze); nazwa treningu i nazwa ćwiczenia w banerze do dwóch linii; „Ustawienia sugestii” zaczynają się trzema krótkimi punktami — testy listy w obu klientach; apka na urządzeniu niesprawdzona

## CI. Dopracowanie po uwagach właściciela (#380, #381, #385, #386)

- [~] CI1 Kafelek „Waga” na karcie podsumowania ma mały okrągły znak „+” przy etykiecie, żeby było widać, że dotknięcie dodaje wagę (rozmiar kafelka bez zmian) — testy `SummaryStatsCard.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CI2 Wybór siłowni na ekranie ćwiczenia w statystykach jest w jednym rzędzie z zakładkami sekcji: mały przycisk „Wszystkie” albo nazwa siłowni (przycinana) i strzałka w dół; lista otwiera się pod rzędem, z pełnymi nazwami — `gymResults.test.tsx`, `stats.test.tsx`; apka na urządzeniu niesprawdzona
- [~] CI3 „Wpisz sam” ma drugą linię „kg × powt.” w tym samym wyciszonym stylu, więc trzy przyciski wyboru mają jednakową budowę i wysokość — `WorkoutItemCard.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CI4 „Takie samo przełożenie jak zwykle” nazywa się „Te same ciężary co na zwykłej maszynie” i ma pod spodem zdanie zmieniające się ze stanem (zaznaczone: liczy się 1:1 do tej samej historii i trendu; odznaczone: własna historia i przelicznik wyliczany przez aplikację); dane i działanie bez zmian — `machineUi.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## CM. Superseria z menu ćwiczenia w edytorze planu (ADR 051)

- [~] CM1 Przycisk „⇄ Połącz w superserię z następnym” między ćwiczeniami zniknął; każdy wiersz planu ma „⋯” z „⇄ Połącz w superserię” (okno „Superseria”, „Z czym połączyć <nazwa>?”, dowolne inne ćwiczenie bez pary; partner trafia tuż pod wybrane) albo „Rozłącz superserię” — `linkWithPartner`, fixture `superset.json` (`linkWith`), testy `PlanFormScreen.test.tsx` i `plans.test.tsx`; apka na urządzeniu niesprawdzona
- [~] CM2 Para to jeden blok w przeciąganiu (uchwyt któregokolwiek wiersza przesuwa oba, A1/A2 zostaje, pojedynczy wiersz przeskakuje całą parę; w apce także akcje dostępności „Przesuń wyżej/niżej”) — `moveSupersetBlock`, fixture `superset.json` (`moveBlock`), testy w obu klientach; przeciąganie palcem w apce niesprawdzone na urządzeniu
- [x] CM3 Ramka i pigułki „⇄ SUPERSERIA” / „Rozłącz” bez zmian; kontrakt backendu (`supersetGroups`) bez zmian

## CN. Przeglądarka wersji planu (ADR 052)

- [~] CN1 „Historia” w edytorze planu zastąpiona przez „Wersje”: lista wersji (bieżąca pierwsza i obrysowana, „Wersja N”, „Bieżąca”, zakres dat, liczba treningów), dotknięcie otwiera szczegóły wersji (wyniki: treningi, serie, ostatni trening; ćwiczenia; treningi, dotknięcie otwiera trening), „‹ Wersje” wraca do listy — `versionSummaries`, `versionRangeLabel`, `workoutCountLabel`, `setCountLabel`, fixture `planVersionSummary.json`, testy `PlanVersionsModal.test.tsx` (PWA) i `plans.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CN2 „Historia zmian” (różnice między wersjami) to osobny widok, z listy („Historia zmian ›”) i ze szczegółów („Co się zmieniło ›”) — te same testy; apka na urządzeniu niesprawdzona

## CO. Ustawienia w sekcjach i śledzenie wagi (ADR 053)

- [~] CO1 Główny ekran Ustawień w sekcjach „Preferencje” (Trening, Motyw), „Twoje dane” (eksport CSV, odświeżenie), „Aplikacja” (wersja/aktualizacja, w apce też dokumenty); w PWA karta profilu otwiera Konto, w apce sekcja „Konto” z wierszami (ADR 054); bez osobnego wiersza „Waga” — `MenuScreen.test.tsx` (PWA), `settings.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CO2 „Trener zmienił Twój plan”: karta na Starcie z „Zobacz zmiany” i „Akceptuj”, nigdy w trakcie treningu, żadnego okna (ADR 079, D-108) — fixture `coachChanges.json` (`noticeText`), `coach.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CO3 „Śledzenie wagi” (klucz `gymgate-weight-button`, domyślnie wyłączone, chyba że konto ma wagę): włączone = „Waga” stałym trzecim kafelkiem, wybór dwóch statystyk, „Dziennik wagi” i waga w sugestiach; wyłączone = bez kafelka, trzy statystyki, sugestie bez wagi — `parseWeightTracking`, `cardStats`, fixture `summaryStats.json` (`tracking`, `card`), testy `SummaryStatsCard`, `HomeScreen`, `WorkoutItemCard` w obu klientach; apka na urządzeniu niesprawdzona

## CP. Filtr siłowni i „Ciężary na siłowniach” (#400, #401)

- [~] CP1 Wybór siłowni na ekranie ćwiczenia w statystykach jest węższy (do 96 px) i ma wysokość i wygląd paska zakładek w każdym motywie (pigułka, ramki, podkreślenie) — `gymResults.test.tsx` (PWA), `stats.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CP2 „Ciężary na siłowniach” zniknęły z listy Ćwiczeń; są cichym wierszem na dole Statystyk z opisem „Ostatnie ciężary na każdej siłowni i maszynie”; sam ekran bez zmian, „‹” wraca do Statystyk — `StatsScreen.test.tsx`, `gymResults.test.tsx` (PWA), `stats.test.tsx`, `exercises.test.tsx` (apka); apka na urządzeniu niesprawdzona

## CQ. Bez planów społeczności (#403, ADR 055)

- [x] CQ1 Ekran Plany ma dwie zakładki: „Moje · N” i „Gotowe · N”; zakładka „Społeczność”, oznaczenie „• Publiczny” i przełącznik „Publiczny plan” w formularzu zniknęły; zapis własnego planu robi go prywatnym — fixture `planTabs.json`, testy `PlansScreen.test.tsx`, `PlanFormScreen.test.tsx` (PWA) i `plans.test.tsx` (apka)
- [x] CQ2 „Nowy trening” pokazuje tylko plany własne i wbudowane, także wśród ulubionych (cudzy plan z gwiazdką już się nie pojawia) — fixture `startPlans.json` w obu runnerach; backend bez zmian

## CR. Zakładka Start (#404, ADR 056)

- [~] CR1 Start pierwszą zakładką i ekranem po otwarciu; pasek: Start, Treningi, Trenuj, Ćwiczenia, Plany; Statystyki w szufladzie — testy `BottomNavigation` (PWA), `BottomBar` (apka), touchTargets w obu; apka na urządzeniu niesprawdzona
- [~] CR2 Start: karta podsumowania, „Dodaj dzisiejszą wagę” bez dzisiejszego wpisu, trwający trening albo szybki start tylko z ulubionych planów, najdawniej robiony pierwszy, bez ulubionych bez sekcji (ADR 059) — `HomeScreen.test.tsx` w obu klientach
- [~] CR3 Podpowiedzi celu (asystent progresji, tylko przy włączonych sugestiach) i postępu (rekord e1RM w ostatniej sesji), przy następnym planie tylko o jego ćwiczeniach (ADR 071) — fixture `homeHints.json` w obu zestawach parytetu
- [~] CR4 „Nowy trening”: dni aktywnego planu na górze, następny „Zalecany dziś”; na Starcie wypełnione „Zacznij” tylko przy zalecanym dniu, bez aktywnego planu przycisk „Wybierz plan”; „✓ Aktywny” to obrysowany stan (ADR 073) — fixture `planDays.json` (`startDays`), testy obu klientów; apka na urządzeniu niesprawdzona

## CU. Kafelek „Waga” na Start (ADR 061)

- [~] CU1 Brak przycisku „Dodaj dzisiejszą wagę” pod kartą; kafelek „Waga” wyróżniony akcentem przy włączonym śledzeniu i braku dzisiejszego wpisu; przy wyłączonym śledzeniu „Waga” to opcjonalny wybór, domyślnie bez niej — fixture `summaryStats.json` (`card`, `parse`), testy `SummaryStatsCard.test.tsx` i `HomeScreen.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CU2 Nowa statystyka „Do celu” (ile treningów do celu tygodnia, ✓ po osiągnięciu, – bez celu); kafelki karty wyśrodkowane — fixture `summaryStats.json` (`weekToGoal`, `names`), te same testy; apka na urządzeniu niesprawdzona
- [~] CU3 „Twoje osiągnięcia” na Start: statystyki „Rekord”, „Rekord serii”, „Ulubione”, zmiana wagi z 30 dni, czerwonawa notka o spadku w ostatnim treningu (ADR 062) — fixture `summaryStats.json`, `homeHints.json` (`dip`), testy `HomeScreen.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## CS. Treningi: Historia i Statystyki (#404, ADR 057)

- [~] CS1 Zakładka Treningi ma przełącznik „Historia | Statystyki”; oba widoki podświetlają Treningi w pasku; „Statystyki” w szufladzie działają — `TrainingsSwitch.test.tsx`, `BottomNavigation.test.tsx` (PWA), `TrainingsSwitch.test.tsx`, `BottomBar.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CS2 Zakładka w pasku to „Historia”, przełącznik „Treningi | Statystyki”; nad listą tylko „Filtruj” (panel: szukanie, okres, plan, ćwiczenie, siłownia z własnym szukaniem przy długiej liście) — fixture `historyFilter.json`, `TrainingsScreen.test.tsx` w obu klientach (ADR 063); apka na urządzeniu niesprawdzona
- [~] CS3 „Ostatnie sesje” ćwiczenia: oś czasu z miesiącami, zwinięte serie („3 × 8 · 90 kg”), ▲/▼ względem poprzedniej sesji, badge siłowni przy kilku siłowniach, 12 + „Pokaż więcej” — fixture `sessionTimeline.json`, `StatsExerciseDetailScreen.test.tsx` (PWA), `stats.test.tsx` (apka) (ADR 064); apka na urządzeniu niesprawdzona

## CT. Plany wbudowane to szablony z odbiorcą (#402, ADR 058)

- [~] CT1 „Gotowe” ma chipy „Wszystkie / Mężczyzna / Kobieta / Uniseks” (kobieta i mężczyzna widzą też uniseks), karta planu wbudowanego pokazuje odbiorcę — `byAudience`, fixture `planTemplates.json`, testy `PlansScreen.test.tsx` (PWA) i `plans.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CT2 Plan wbudowany ma tylko „Zacznij z tym planem” (ADR 065; wcześniej „Utwórz własny plan”): okno z nazwą (wpisana nazwa planu albo „(kopia)”, gdy zajęta; walidacja 3–100 znaków i zajętej nazwy), kopia z ćwiczeniami, alternatywami i superseriami, potem zakładka „Moje” i toast — `copyName`, `copyNameError`, te same testy; apka na urządzeniu niesprawdzona
- [x] CT3 „Nowy trening” pokazuje tylko własne plany (podpowiedź, gdy brak); „Zacznij z gotowego planu” kopiuje plan pod jego nazwą (albo używa tej kopii) i zaczyna na niej — fixture `startPlans.json`, `starterPlans.json` (`ownCopyOf`), testy `startFromPlan.test.ts` i `WorkoutFormModal.test.tsx` (PWA), `HomeScreen.test.tsx` i `newWorkoutSheet.test.tsx` (apka)
- [x] CT4 `audience` w pull i w lokalnej tabeli `plans` (migracja 0013 czyści kursor) — `pull.test.ts`, `migrations.test.ts`; backend `plan-templates.itest.ts`
- [~] CT5 Formularz każdego planu ma „Dla kogo: Mężczyzna / Kobieta / Uniseks” (domyślnie Uniseks; ADR 060, OQ-5); `audience` w `POST/PUT /api/plans` i `plan.create/update`, pominięte zostawia zapisaną wartość; kopia („Utwórz własny plan”) zachowuje odbiorcę — testy `PlanFormScreen.test.tsx` (PWA), `plans.test.tsx`, `repositories.test.ts` (apka), `plan-templates.itest.ts` (backend); apka na urządzeniu niesprawdzona

## CP. Plany z dniami (ADR 065)

- [~] CP1 Plan z dniami to jedna karta: nazwa, „N dni”, dni po kolei (każdy z „Rozpocznij trening” i „⋯”), „+ Dzień” otwiera formularz dnia tego planu; liczniki zakładek liczą plany — fixture `planDays.json` (`groupPlanDays`, `dayTitle`), `PlansScreen.test.tsx` (PWA), `plans.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CP2 (zastąpione przez CA7, ADR 070) Formularz: „Plan z dniami” + „Nazwa dnia”; dzień dołącza do planu o tej nazwie na koniec albo zaczyna nowy, wiersz nazywa się „<plan> - <dzień>”; wyczyszczenie pola rozgrupowuje — `programChoice`, `dayRowName`, `PlanFormScreen.test.tsx` (PWA), `plans.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CP3 „Zacznij z tym planem” na wbudowanym planie z dniami kopiuje wszystkie dni do jednego nowego planu (nazwa wolna dla każdego dnia) — `programCopyName`, `programCopyError`, `duplicateProgram` (apka, jedna transakcja), te same testy; apka na urządzeniu niesprawdzona
- [x] CP4 Pola dni w `POST/PUT /api/plans`, `duplicate`, `plan.create/update/duplicate`, pull i lokalnej tabeli `plans` (migracja 0014 czyści kursor); migracja backendu grupuje wbudowane FBW — `plan.service.test.ts`, `plan.controller.test.ts`, `seedWorkoutPlans.test.ts`, `repositories.test.ts`, `pull.test.ts`

## CA. Aktywny plan i ulubione całe plany (ADR 067)

- [~] CA1 Plan z dniami ma jedną gwiazdkę (całego planu), dni jej nie mają; przełącza wszystkie dni; plan nie rozpada się między „Ulubione” i „Pozostałe” — `PlansScreen.test.tsx` (PWA), `plans.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] CA2 „Moje”: „Ustaw jako aktywny” na każdym planie, aktywny ma „Aktywny” (ponowne dotknięcie czyści); zapis na koncie: `PATCH /api/auth/me` `activePlanKey` (PWA), `profile.setActivePlan` przez kolejkę (apka), pull i lokalny profil — testy obu klientów, `auth.schema.test.ts`, `sync.service.test.ts`; apka na urządzeniu niesprawdzona
- [~] CA3 Start z aktywnym planem pokazuje tylko ten plan ze wszystkimi dniami, „Zalecany dziś” na dniu po ostatnio zrobionym; bez aktywnego zostaje szybki start i podpowiedź — fixture `planDays.json` (`active`), testy Startu w obu klientach; apka na urządzeniu niesprawdzona
- [~] CA4 Dni własnego planu przeciąga się na ekranie „Edytuj plan” (ADR 068; PWA: za uchwyt „⠿”; apka: `ReorderList`); nowa kolejność zapisuje się jako `dayOrder` — `dayOrderChanges`, testy obu klientów; przeciąganie na urządzeniu niesprawdzone

## CO. Trener i podopieczny (ADR 074, D-102, D-103)

- [~] CO1 Ustawienia → „Trener”: kod, pytanie o zgodę („Zgadzam się” / „Nie teraz”), „Zakończ współpracę” z pytaniem, bez sieci tylko komunikat — `coach.test.tsx` w obu klientach; link `/#trener=` tylko w PWA; apka na urządzeniu niesprawdzona
- [~] CO2 „Trener zmienił Twój plan”: karta na Starcie z „Zobacz zmiany” i „Akceptuj”, nigdy w trakcie treningu, żadnego okna (ADR 079, D-108) — fixture `coachChanges.json` (`noticeText`), `coach.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [x] CO3 Trwający trening zostaje na dniu planu, z którym się zaczął (podpowiedzi, zamiany, pary, pominięcia); własna edycja planu działa od razu — `workoutPlanSnapshot.test.ts` (PWA), `startPlan.test.ts` (apka)
- [~] CO4 Panel trenera „Podopieczni” (lista, zaproszenie, plany, edytor ze szkicem, wysyłka) — `coachPanel.test.tsx`, `clientPlanDraft.test.ts` w obu klientach, fixture `coachChanges.json`; apka na urządzeniu niesprawdzona
- [~] CO5 „Postępy” podopiecznego (tygodnie, mięśnie, rekordy, historia, wykres ćwiczenia), do odczytu — `coachPanel.test.tsx` w obu klientach, `coach.itest.ts`; apka na urządzeniu niesprawdzona
- [x] CO6 Powiadomienia na telefon o zmianie planu: usunięte (ADR 079, D-108)

## CV. Plan prowadzi do treningu (ADR 076, D-105)

- [~] CV1 Start i „Nowy trening”: „Dziś: <dzień>” z jednym wypełnionym przyciskiem, pozostałe dni niżej; karta planu z „Rozpocznij <dzień>” na całą szerokość — `HomeScreen`, `WorkoutFormModal` / `newWorkoutSheet`, `PlansScreen` / `plans` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CV2 Plan startowy kopiuje wszystkie dni i staje się aktywny; trening z planu ma od razu ćwiczenia (też offline) — fixture `starterPlans.json`, `startFromPlan.test.ts` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CV3 Pierwsze niezrobione ćwiczenie otwiera się samo na starcie, po powrocie i po zaplanowanych seriach — fixture `nextExercise.json`, `WorkoutFlow.test.tsx` / `workoutFlow.test.tsx`; apka na urządzeniu niesprawdzona
- [~] CV4 Jeden pasek: powrót, „N z M ćwiczeń zrobione”, zegar, „Więcej”; „Zakończ trening” wyciszony do końca; usuwanie serii w edytorze — testy jak CV3; apka na urządzeniu niesprawdzona
- [~] CV5 „Wpisz sam”: ostatni ciężar na szaro, −/+ liczą od niego, puste pole nie zapisuje podpowiedzi — fixture `setStep.json`, `SetEditor.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CV6 Propozycja timera przerwy raz na urządzenie, bez blokowania — fixture `restTimer.json`, testy jak CV3; apka na urządzeniu niesprawdzona
- [x] CV7 Niewykorzystana notatka wraca po usunięciu ćwiczenia z trwającego treningu albo tego treningu — `workout.repository` (backend), `repositories.test.ts` (apka)

## CW. Zwarte Ćwiczenia i Historia (ADR 078, D-107)

- [~] CW1 Ćwiczenia: wiersz ze zdjęciem, partią, sprzętem, ostatnim wynikiem i rekordem; zdjęcie obok przycisku wiersza, nie w nim — fixture `exerciseResult.json`, `ExerciseList.test.tsx` / `exercises.test.tsx`; apka na urządzeniu niesprawdzona
- [~] CW2 Historia: treningi po miesiącach, trening w toku w jednym wierszu, „Filtruj” i sortowanie w jednym rzędzie — fixture `historyFilter.json` (`months`), `TrainingsScreen.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CW3 „Filtruj” (zastępuje panel z CS2): okno z listami jako drugi krok, licznik wyników, chipy do usuwania — fixture `historyFilter.json` (`chips`, `search`, `resultsLabel`), testy jak CW2; apka na urządzeniu niesprawdzona

## CX. Ekran treningu: bieżące ćwiczenie i wiersze (ADR 080, D-109)

- [~] CX1 Otwarte ćwiczenie w ramce akcentu ze zdjęciem i „⋯”; zwinięte jako wiersze jednej karty z linią stanu (zmienia BZ1: „⋯” tylko przy otwartym) — fixture `workoutLine.json`, `WorkoutExerciseList.test.tsx` / `WorkoutItemCard.test.tsx`; apka na urządzeniu niesprawdzona
- [~] CX2 „✓ Seria N”, cały wiersz otwiera edytor; następna seria podpisana — testy jak CX1; apka na urządzeniu niesprawdzona
- [~] CX3 −/+ po bokach wartości (`StepField`, zmienia AB4) — `StepField.test.tsx` (PWA), `SetEditor.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] CX4 Pasek postępu z odcinkiem na ćwiczenie, rośnie po każdej serii — fixture `nextExercise.json` (`parts`), `WorkoutFlow.test.tsx` (PWA); apka na urządzeniu niesprawdzona

## CY. Plany: aktywny otwarty, pozostałe jako wiersze (ADR 081, D-110)

- [~] CY1 „Moje”: aktywny plan na górze, otwarty, z jedynym wypełnionym przyciskiem; pozostałe jako wiersze, jeden otwarty naraz — fixture `planShelf.json` (`order`, `open`), `PlansScreen.test.tsx` / `plans.test.tsx`; apka na urządzeniu niesprawdzona
- [~] CY2 Dzień jako wiersz z ćwiczeniami po stuknięciu, „Dziś” albo „Zacznij”; edycja, ulubione i wyłączenie aktywnego w „⋯” (zmienia CV1 dla karty planu) — testy jak CY1; apka na urządzeniu niesprawdzona
- [~] CY3 „Gotowe” bez gwiazdki, filtr „Dla kogo” bez wypełnienia; szukanie i sortowanie od 6 planów — fixture `planShelf.json` (`tools`), testy jak CY1; apka na urządzeniu niesprawdzona

## CZ. Spokojne motywy (ADR 082, D-113)

- [~] CZ1 Sekcja „Spokojne” pod „Własnym”: Kreda, Las, Piernik, Fiord, każdy z przełącznikiem „Ciemny | Jasny”; kolory z `npm run gen:themes`, czytelność 4,5:1 — fixture `themeFallback.json`, `useTheme.test.ts` i `ThemePicker.test.tsx` (PWA), `themes.test.ts` i `settings.test.tsx` (apka); apka na urządzeniu niesprawdzona

## DA. Wybór przy pustym treningu i siłownia w historii (ADR 083, 084, D-114)

- [~] DA1 Trening z planu zaczyna się pusty: „Dodaj wszystkie (n)” albo „Po kolei”, postęp liczy cały plan, dwa szybkie dotknięcia nic nie dublują (zmienia CV2) — `startFromPlan.test.ts` w obu klientach, `WorkoutDetailSuperset.test.tsx` / `workoutFlow.test.tsx`; apka na urządzeniu niesprawdzona
- [~] DA2 Siłownia w osobnej linii w Historii i przy każdej sesji ćwiczenia — fixture `sessionTimeline.json`, `TrainingsScreen.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DB. Funty na wybranej maszynie (ADR 085, D-115)

- [~] DB1 „kg | lb” w edytorze serii, zapamiętane na urządzeniu dla maszyny w danej siłowni; zapis zawsze w kg, w edytorze widać „W historii: 61,23 kg” — fixture `weightUnit.json`, `weightUnitUi.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] DB2 „Jak ostatnio”, „Sugerowane”, −/+ (5 lb przy skoku 2,5 kg), okno innej maszyny i „Dziś spróbuj” na Starcie w lb, zaokrąglone do skoku — testy jak DB1; w apce także Live Activity; na urządzeniu niesprawdzone
- [~] DB3 Ciężar ok. 2,2 raza większy niż ostatnio: „Ta sama, ale to były funty (lb)” przelicza serię i zapamiętuje jednostkę — testy jak DB1

## DC. Jednostki w ustawieniach, statystyki w kg albo lb (ADR 086, 087, D-118, D-119)

- [~] DC1 Ustawienia → Trening → „Jednostki”: „Funty na maszynach” z każdą siłownią ćwiczenia i przełącznikiem „kg | lb” — fixture `unitPlaces.json`, `UnitsSection.test.tsx` (PWA), `unitsSection.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DC2 Statystyki, rekordy i wykresy w jednej jednostce, wybieranej w ustawieniach albo przy wykresie — `StatsExerciseDetailScreen.test.tsx` (PWA), `stats.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DC3 „Wpisz sam” z wpisanymi ostatnimi wartościami (zmienia CV5) i „0 z 3 serii” na zwiniętym ćwiczeniu — fixture `readySet.json`, `workoutLine.json`, `WorkoutItemCard.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DD. Okna, opisy ustawień, menu od krawędzi (#466, #467, #468, D-120, D-121, D-122)

- [~] DD1 Okno wyższe niż ekran przewija się pod tytułem — `ProgressionSettingsModal.test.tsx` (PWA), `progression.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DD2 Jedna krótka linijka pod każdym ustawieniem (zmienia BR1) — fixture `progression.json` (`settingDescriptions`), testy ekranu Trening w obu klientach
- [~] DD3 Menu od lewej krawędzi na każdym ekranie PWA; apka jak w D-08 — `NavigationDrawer.test.tsx`; prawdziwy gest iPhone'a niesprawdzony
- [x] DD4 Ikona GymGate w PWA (tylko PWA; apka ma ją od początku)

## DE. Filtry po powrocie, zakładki ćwiczenia (D-124)

- [x] DE1 Ćwiczenia, Historia i Plany zachowują filtry po powrocie z podrzędnego ekranu — `ExerciseList.test.tsx`, `TrainingsScreen.test.tsx`, `AuthenticatedApp.test.tsx` (PWA); apka trzyma zakładki w pamięci
- [x] DE2 Stuknięta zakładka na ekranie ćwiczenia nie miga — `StatsExerciseDetailScreen.test.tsx` (PWA); apka zmienia zakładkę dopiero po zatrzymaniu przewijania

## DF. Karta „Ostatnio słabiej” i edytor nad klawiaturą (ADR 088, D-125, D-126, D-127)

- [~] DF1 „Ostatnio słabiej” w neutralnych kolorach, z ciężarem, do którego wrócić — fixture `homeHints.json` (`dip`), `HomeScreen.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] DF2 Edytor serii z linijką błędu przewija się nad klawiaturę — `SetEditor.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DG. Pytanie przed zakończeniem i powrót do treningu (ADR 089, D-128)

- [~] DG1 „Zakończyć trening?” z tym, co zostało z planu — fixture `nextExercise.json` (`finish`), `WorkoutFlow.test.tsx` (PWA), `workoutFlow.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DG2 „Wróć do treningu” w podsumowaniu, także offline — `useWorkoutCompletion.test.ts`, `DataContext.test.tsx` (PWA), `workoutFlow.test.tsx`, `repositories.test.ts` (apka), `sync-push.itest.ts` (serwer); apka na urządzeniu niesprawdzona

## DH. „Kolejne z planu” pod aktualnym ćwiczeniem (ADR 090, D-129)

- [~] DH1 Baner pod ćwiczeniem, które się robi, a na górze z wyróżnieniem, gdy wszystkie są zrobione — fixture `nextExercise.json` (`banner`), `WorkoutFlow.test.tsx` (PWA), `workoutFlow.test.tsx` (apka); apka na urządzeniu niesprawdzona

## DI. Poprawki z przeklikania (D-130, D-131, D-132)

- [~] DI1 Skopiowany gotowy plan staje się aktywny, gdy żadnego nie ma — `PlansScreen.test.tsx` (PWA), `plans.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [x] DI2 Trening zaczęty offline zachowuje czas startu — `DataContext.test.tsx` (PWA), `reliability.itest.ts` (serwer); apka robi to od początku
- [~] DI3 „Rekordy” i „Aktualne” w powtórzeniach, gdy nie ma obciążenia; kafelki „Ostatni miesiąc” i „Ostatni rok” — `StatsScreen.test.tsx` (PWA), `stats.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DI4 Pusty ciężar trzeba wpisać, poza ćwiczeniami z masą ciała — fixture `setValidation.json` (`emptyWeight`), `SetEditor.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DJ. Nowe motywy, Historia tygodniami, panel serii (ADR 092, 093, 094, D-134)

- [~] DJ1 Klasyczne motywy w nowych kolorach, nowy jasny Żar, osobny kolor rekordów — `gen:themes -- --check`, `themes.test.ts`, `useTheme.test.ts` (kontrast), zrzuty PWA; apka na urządzeniu niesprawdzona
- [~] DJ2 Wybór motywu na jednym ekranie z podglądem, „Ciemny | Jasny | Jak telefon”, „Własny” w osobnym kroku (zmienia L2, AB18) — fixture `themeMode.json`, `ThemePicker.test.tsx`, `useTheme.custom.test.ts` (PWA), `settings.test.tsx`, `ThemeProvider.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DJ3 Historia: tygodnie w miesiącu z wynikiem celu, liczba rekordów przy treningu (zmienia CW2) — fixture `historyFilter.json` (`months`), `workoutRecords.json`, `TrainingsScreen.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] DJ4 Serię wpisuje się w jednym panelu na dole, na liście wiersz z wartościami na bieżąco (zmienia AN1, AX2, CX3) — `SetEditor.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DK. Wygoda ze zgłoszeń właściciela (ADR 096, D-138)

- [~] DK1 „Zamień na alternatywę” zostawia ćwiczenie na jego miejscu — `DataContext.test.tsx`, `WorkoutSuperset.test.tsx` (PWA), `repositories.test.ts` (apka); apka na urządzeniu niesprawdzona
- [~] DK2 Przełącznik działa po dotknięciu całego wiersza — `touchTargets.test.tsx` (PWA), `components.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DK3 Skróty i angielskie nazwy w wyszukiwarce, najczęściej robione wyżej (zmienia BF1) — fixture `exerciseSearch.json` w obu runnerach; apka na urządzeniu niesprawdzona
- [~] DK4 Rekordy z nazwami w Historii i z wynikami w ukończonym treningu — fixture `workoutRecords.json`, `TrainingsScreen.test.tsx`, `WorkoutSummaryCard.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] DK5 „Poprzednia seria” od drugiej serii, strzałka przy „Data i siłownia”, wyraźniejsze „Ostatnio słabiej” — `WorkoutItemCard.test.tsx`, `HomeScreen.test.tsx`; apka na urządzeniu niesprawdzona

## DL. Jeden zapis czasu i drobne poprawki z przeglądu (D-139)

- [~] DL1 „1 h 15 min” i zegar „1:14:23” wszędzie, suma miesiąca od 10 h w pełnych godzinach — fixture `duration.json`, `summaryStats.json` w obu runnerach; apka na urządzeniu niesprawdzona
- [~] DL2 „Usuń trening” osobno i w kolorze ostrzeżenia — PWA przeklikana w WebKit i Chromium; apka na urządzeniu niesprawdzona
- [~] DL3 Nowe ćwiczenie: nazwa, główne mięśnie, sprzęt, reszta pod „Więcej” — `AddExerciseScreen.test.tsx` (PWA), `exercises.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] DL4 „1 z 7 ćwiczeń z planu” i pochwała dopasowana do wyniku, data ukończonego treningu raz (D-140) — fixture `summaryCheer.json`, `WorkoutSummaryModal.test.tsx`, `WorkoutSummaryCard.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DM. Podpowiedź na karcie ćwiczenia (ADR 097)

- [~] DM1 Przed pierwszą serią ramka mówi, co dziś dołożyć i dlaczego; po serii z propozycji jedna linijka z liczbami; po „Jak ostatnio” ramki nie ma — `progressTip`, fixture `progressTip.json`, `WorkoutItemCard.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona
- [~] DM2 Od drugiej serii pierwszy przycisk pokazuje same liczby, bez „Poprzednia seria” (zmienia DK5) — `WorkoutItemCard.test.tsx`, `machineUi.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DN. Start po dzisiejszym treningu (ADR 098)

- [~] DN1 Po ukończonym dziś treningu, z planu albo nie, Start pokazuje „Trening zrobiony” i następny dzień planu, bez przycisku startu; w „Nowy trening” i na karcie planu „Następny” zamiast „Dziś” — `trainedToday`, fixture `workoutDates.json`, `HomeScreen.test.tsx` w obu klientach; apka na urządzeniu niesprawdzona

## DO. Ankieta planu i przewodnik (ADR 100)

- [~] DO1 Bez własnego planu Start zadaje 4 pytania (wersja, staż, dni, priorytet) i proponuje gotowy plan oraz drugi, po jednym dniu na ekranie, każde ćwiczenie w swoim wierszu ze zdjęciem; „Wybieram ten plan” zapisuje cały plan jako własny i aktywny, bez startu treningu (zastępuje AO1) — fixture `planMatch.json`, `PlanMatchCard.test.tsx`, `HomeScreen.test.tsx` w obu klientach; PWA przeklikana, apka na urządzeniu niesprawdzona
- [~] DO2 Przewodnik podświetla przycisk do wciśnięcia i ten przycisk działa normalnie: zakładki po kolei, potem ankieta, „Rozpocznij trening”, dodanie ćwiczeń, pierwsza seria i „Zakończ trening”; „Pomiń samouczek” kończy całość i zostaje na urządzeniu; sekcja „Samouczek” w Ustawieniach włącza jeden z trzech tematów, także po zakończonych treningach — fixture `tour.json`, `Tour.test.tsx` (PWA), `tour.test.tsx` (apka); PWA przeklikana w 24 motywach, apka na symulatorze iPhone 17 (jeden motyw); Android niesprawdzony
- [~] DO3 Samouczek „Plany” ma podpowiedź po każdym dotknięciu: trening z planu, „Zacznij z tym planem”, a we własnym planie „Dodaj dzień”, „Dodaj ćwiczenia”, „Zapisz”, „Dodaj kolejny dzień” (ADR 111, rozszerza DO2) — fixture `tour.json`, `Tour.test.tsx` (PWA), `tour.test.tsx` (apka); PWA przeklikana na 320, 375 i 1280 px, apka na symulatorze iPhone 17; Android niesprawdzony

## DP. „Powtórz” albo „Spróbuj” przed serią (ADR 101)

- [~] DP1 „Powtórz” i „Spróbuj +2,5 kg” zapisują jednym dotknięciem, „Wpisz inny wynik” niżej otwiera edytor; „Spróbuj” znika po osiągnięciu propozycji, „Lżej” wraca do ciężaru z ostatniego treningu (zmienia CH1, CI3, DM2) — fixture `readySet.json`, `progressTip.json`, `WorkoutItemCard.test.tsx` w obu klientach
- [~] DP2 Zamiast ramki jedna linijka pod „Seria 2 z 3”: „Ostatnio 60 kg × 8, 8, 8”, „Jeszcze 2 razy to samo” (zmienia DM1) — jak DP1

## DQ. Zdjęcia na jednym ekranie (#551) i podpowiedzi w obrębie siłowni (#552, ADR 102)

- [~] DQ1 Okno ze zdjęciami ćwiczenia pokazuje początek i koniec ruchu w całości, bez przewijania, na każdym rozmiarze ekranu — PWA `.gg-photos` w `index.css`, apka `photoSide.test.ts`
- [~] DQ2 „Ostatnio słabiej”, „Ostatnio dobrze Ci idzie” i „Dziś spróbuj” nie mieszają wyników maszyn z różnych siłowni — fixture `homeHints.json` (`dip`, `gyms`) w obu klientach

## DR. Pierwsze ustawienia (#540, ADR 103)

- [~] DR1 Po wyborze pierwszego planu Start raz pyta o ustawienia: „Zostaw domyślne” albo „Ustaw po swojemu” z sześcioma pytaniami; każda odpowiedź zapisuje się od razu tam, gdzie w Ustawienia → Trening — fixture `firstSetup.json`, `FirstSetupCard.test.tsx` w obu klientach

## DS. Udostępnianie treningu (#510, ADR 104)

- [~] DS1 „Udostępnij” w podsumowaniu treningu otwiera systemowe okno z obrazkiem PNG; trening bez serii nie ma przycisku — fixture `shareCard.json`, `WorkoutSummaryModal.test.tsx` w obu klientach

## DT. Tagi wyszukiwania ćwiczeń

- [~] DT1 Każde ćwiczenie wbudowane znajduje się po nazwie angielskiej i potocznej, po ćwiczeniach z tym słowem w nazwie — fixture `exerciseSearch.json` (`tags`, `tagSearch`, `ranking`)

## DU. Własne zdjęcie maszyny (#502, ADR 105)

- [~] DU1 W treningu z siłownią okno zdjęć ma zakładkę „Moje zdjęcie”: dodanie, zmiana i usunięcie po pytaniu; bez internetu komunikat i nic nie ginie — `GymPhoto.test.tsx` w obu klientach

## DV. Trening w toku: zakładki ćwiczeń (ADR 109, D-155)

- [~] DV1 Na ekranie jedno ćwiczenie, pozostałe w zakładkach na górze z postępem serii; superseria wspólnie; niezapisana notatka przetrwa przełączenie (zmienia CX1 i CX4 dla treningu w toku) — fixture `nextExercise.json` (`current`, `banner`), `WorkoutFlow.test.tsx` (PWA), `workoutFlow.test.tsx`, `supersets.test.tsx` (apka)

## DW. Start, wiedza i warianty planów (#576–#580, ADR 112 i 113)

- [~] DW1 „Twoje osiągnięcia” są w Statystykach; Start ma wiersz „Dzisiejsza waga” tylko bez dzisiejszego wpisu i z włączonym zapisywaniem (zmienia CU1–CU3) — `AchievementsSection.test.tsx`, `HomeScreen.test.tsx` w obu klientach
- [~] DW2 „Warto wiedzieć” na Starcie proponuje pierwszy nieprzeczytany artykuł i znika po ostatnim; „Wiedza o treningu” w Ustawieniach ma wszystkie, działa offline — fixture `articles.json`, `knowledge.test.tsx` w obu klientach
- [~] DW3 „Pomiń” w ankiecie o plan chowa ją na stałe na urządzeniu — `HomeScreen.test.tsx`, `PlanMatchCard.test.tsx` w obu klientach
- [~] DW4 „Gotowe” ma jedną kartę na plan z wyborem „Ile dni w tygodniu”, a ankieta dobiera wariant — fixture `planFamilies.json`, `planMatch.json`
- [~] DW5 Przycisk gotowego planu to „Dodaj do moich planów” (dawniej „Zacznij z tym planem”, zmienia CT2, CP3 i DO3) — testy Planów w obu klientach
- [~] DW6 Rekordy treningu w Historii w jednej linii z medalem — fixture `workoutRecords.json` (`lines`)

## DX. Sugestie tylko przy jasnych danych (ADR 114)

- [~] DX1 „Ustawienia sugestii”: „Kiedy podpowiadać” (Tylko pewne / Częściej) i przełącznik na każdy rodzaj podpowiedzi — `ProgressionSettingsModal.test.tsx` (PWA), `progression.test.tsx` (apka)
- [~] DX2 „Podpowiedzi przy tym ćwiczeniu” w oknie zakresu powtórzeń — te same testy
- [~] DX3 Reguły, krok ciężaru i zakres poznane z historii — fixture `progression.json`, `progressTip.json`, `readySet.json`
- [~] DX4 „Maszyny” pokazują margines przełożenia („±7%”), a powyżej 20% nie ma podpowiedzi ciężaru — fixture `machineRatio.json`, `machineSetups.json`

## DY. Nagłówek treningu, plany, ankieta i samouczek (D-163 – D-165)

- [~] DY1 Nagłówek treningu: nazwa do dwóch linii, pod nią czas i „Zrobione: x z y” — `WorkoutFlow.test.tsx` (PWA), `workoutFlow.test.tsx` (apka)
- [~] DY2 Ankieta: siedem pytań, do trzech partii, plan dopasowany i zapisany z tymi ćwiczeniami — `planMatch.json`, `planTailor.json`, `PlanMatchCard.test.tsx`, `startFromPlan.test.ts` (oba)
- [~] DY3 „Dobierz plan do mnie” w „Gotowe” otwiera ankietę w oknie — `PlansScreen` (oba)
- [~] DY4 „Samouczek” w menu z lewej, sześć samouczków, bez sekcji w Ustawieniach — `tour.json`, `NavigationDrawer.test.tsx`, `Tour.test.tsx` (PWA), `Drawer.test.tsx`, `tour.test.tsx` (apka)
- [~] DY5 Jedna karta na gotowy plan, osoba i dni przełączane w środku, bez filtra nad listą — `planFamilies.json`, `PlansScreen.test.tsx` (PWA), `plans.test.tsx` (apka)
- [~] DY6 Teksty bez długich myślników, „Kilka wariantów”, ćwiczenia dnia ze zdjęciem i partiami: reguła lintu, `plainText.test.ts`, `PlanExerciseRow` (oba)
- [~] DY7 Podniesione kilogramy za przyciskiem w podsumowaniu i w Statystykach, z jednym porównaniem: `liftedKg.json`, `WorkoutSummaryModal.test.tsx`, `LiftedButton.test.tsx` (oba); zastępuje BX1
- [~] DY8 Ekran nie gaśnie w treningu w toku: `useScreenAwake` z testem (oba)
- [~] DY9 Kopia gotowego planu „FBW 2 dni”: `planFamilies.json`, `planTailor.json`, `startFromPlan.test.ts` (oba)
- [~] DY10 Ciekawostka z podniesionymi kilogramami na Starcie: `liftedKg.json` (`fact`), `LiftedFact.test.tsx` (oba)
- [~] DY12 Szacowany czas dzisiejszego treningu na Starcie i w „Trenuj” oraz pojedynczego ćwiczenia w jego szczegółach: `planTime.json`, `HomeScreen.test.tsx`, `StatsExerciseDetailScreen.test.tsx` (PWA), `stats.test.tsx` (apka)
- [~] DY13 (#607, ADR 127) Czas treningu ze stoperem otwiera timer: 1, 2, 3, 4 min od razu albo „Własny czas”; pastylka „Timer 4:32 ✕” nad dolnym paskiem, na końcu wibracja (w PWA też dźwięk) i „Koniec czasu”; działa obok przerwy i przy wyłączonej, wraca po zamknięciu aplikacji, kończy się z treningiem — fixture `restTimer.json`, `CustomTimer.test.tsx` w obu klientach

## DZ. Luźny trening obok planu (#611, ADR 129, ADR 130, D-181)

- [~] DZ1 Każdy ukończony trening liczy się do celu i serii; „poza celem” usunięte (ADR 130): `weeklyStreak.json`, `summaryStats.json`, `historyFilter.json` (oba)
- [~] DZ3 „Inne treningi” w „Trenuj”: `planShelf.json`, `WorkoutFormModal.test.tsx`, `newWorkoutSheet.test.tsx`
- [~] DZ4 Karta „Luźny trening” na Starcie z innymi własnymi planami, także po dzisiejszym treningu; trening z innego planu nie chowa głównego (ADR 130): `planShelf.json`, `workoutDates.json`, `HomeScreen.test.tsx` (oba)

## EA. Ćwiczenia na czas (#591, ADR 128, D-180)

- [~] EA1 Seria na czas we wszystkich wyliczeniach: rekord, wykres, poprzednie serie, historia, podsumowanie, obrazek, CSV, trener, szacowany czas: `timedSets.json`, `StatsExerciseDetailScreen.test.tsx` (PWA), `stats.test.tsx`, `trainedExercises.test.ts` (apka)
- [~] EA2 Własny wybór „czas albo powtórzenia” dla ćwiczenia, ten sam na każdym urządzeniu: `timedSets.json` (oba), `timedSets.test.ts` (apka)
- [~] EA3 „Licz czas” w treningu otwiera cel (ostatni czas albo 0:30), „Start” liczy w górę: pasek ze znakiem celu, sygnał, „+0:10”, „Stop” zapisuje wytrzymany czas; cel i licznik wracają po zamknięciu aplikacji; bez „0 kg” przy czasie; „Wpisz czas” i edycja serii: `setCount.json`, `TimedSet.test.tsx` (PWA), `timedSet.test.tsx` (apka)
- [~] EA4 Przełącznik „Powtórzenia / Czas” w menu ćwiczenia w treningu i w ustawieniach ćwiczenia: `ProgressionSettingsModal.test.tsx` (PWA), `progression.test.tsx`, `timedSet.test.tsx` (apka)

## EB. Polskie nazwy ćwiczeń (ADR 131, D-182)

- [~] EB1 Wyszukiwarka znajduje ćwiczenie po dawnej, angielskiej i potocznej nazwie, także własne ćwiczenie ze starą nazwą: `exerciseSearch.json` (oba)

## EC. Zgłoszenia z 29.12.2026 (ADR 133 – 135, D-184)

- [~] EC1 Statystyki bez „Twoich osiągnięć” i wyboru trzech kafelków (#635, zmienia CU1–CU3 i DW1): `StatsScreen` (oba), `bodyWeight.json` (`tracking`)
- [~] EC2 Większy ciężar po trzech seriach u góry zakresu w jednym treningu; bez „Które serie liczyć” (#638): `progression.json`, `ProgressionSettingsModal.test.tsx` (PWA), `progression.test.tsx` (apka)
- [~] EC3 Kg albo lb tylko w edytorze serii, bez okna w ustawieniach; jednostka osobna dla siłowni i maszyny, odczytana też z historii (#640, ADR 137, zmienia listę z ADR 086): `weightUnit.json` (`history`, `picked`), `UnitsSection.test.tsx` (PWA), `unitsSection.test.tsx` (apka)

## ED. Animacje (ADR 138, D-186, #613)

- [~] ED1 Zapis serii, skończone ćwiczenie, rekord przy serii w trakcie treningu, koniec treningu, przerwa, − i +, kg/lb: `recordSet.json` (oba), `motion.test.tsx` (oba), `WorkoutItemCard.test.tsx` (apka)
- [~] ED2 Cel tygodnia raz na tydzień: `motion.test.tsx` (PWA), `StreakButton.test.tsx` (apka)
- [~] ED3 Ekrany, okienka, usuwanie i „Cofnij”, Start, paski partii, podniesione kilogramy, dolny pasek w każdym motywie, przeciąganie; ograniczony ruch wyłącza wszystko: `motion.test.tsx` (oba)

## EE. Ustawienia i wibracja (ADR 139, D-187, #636, #639)

- [~] EE1 Grupy „Trening”, „Aplikacja”, „Trener”, „Twoje dane”; w „Trening” trzy wiersze z bieżącymi wartościami i trzy krótkie ekrany; karta profilu otwiera konto (zmienia układ z ADR 054 i 106): `MenuScreen.test.tsx`, `TrainingSettingsScreen.test.tsx` (PWA), `settings.test.tsx` (apka)
- [~] EE2 „Wibracja na koniec” wyłączona, dopóki się jej nie włączy; działa dla przerwy, timera i serii na czas; w PWA bez śladu tam, gdzie przeglądarka nie wibruje: `TrainingSettingsScreen.test.tsx` (PWA), `settings.test.tsx` (apka), `CustomTimer.test.tsx`, `RestTimerChip.test.tsx` (oba)

## EF. Puste miejsca zachęcają (ADR 141, D-189)

- [~] EF1 „Nowy trening” bez planu: ankieta w tym samym oknie, „Wybierz gotowy plan”, „Trenuj bez planu”; linijka z dniem i siłownią zamiast „Data i siłownia” (zmienia BE1 i DK5): `WorkoutFormModal.test.tsx` (PWA), `newWorkoutSheet.test.tsx` (apka)
- [~] EF2 Dzień planu ze zdjęciami ćwiczeń, pozostałe dni z liczbą ćwiczeń i ostatnią datą; X zamiast „Pomiń” (zmienia DW3): `HomeScreen.test.tsx`, `PlanMatchCard.test.tsx` (oba)
- [~] EF3 Historia i Statystyki przed pierwszym treningiem, pierwsza waga, pierwszy plan: `TrainingsScreen.test.tsx`, `StatsScreen.test.tsx`, `bodyWeight.test.tsx` (PWA), `stats.test.tsx`, `bodyWeight.test.tsx`, `plans.test.tsx` (apka)
- [~] EF4 Pusty trening bez planu podpowiada ćwiczenia: `FirstExercise.test.tsx` (PWA), `WorkoutItemCard.test.tsx` (apka)

## EG. Karta o polityce prywatności (ADR 142, D-190)

- [x] EG1 Karty nie ma: właściciel kazał ją usunąć z obu klientów (ADR 145, D-194)

## EH. Słabsze treningi i podniesione kilogramy (ADR 143, D-191)

- [~] EH1 „Ostatnio słabiej” dopiero po dwóch lżejszych treningach z rzędu, nie gdy ostatni idzie w górę (zmienia DF1): fixture `homeHints.json` (`dip`), `HomeScreen.test.tsx` (oba)
- [~] EH2 Podsumowanie treningu od razu z rysunkiem i porównaniem kilogramów: `WorkoutSummaryModal.test.tsx` (oba)

## EI. Menu ćwiczenia w treningu (ADR 144, D-192)

- [~] EI1 „Pomiń ćwiczenie” dla ćwiczenia z planu bez serii: fixture `planNext.json` (`slots`), `WorkoutFlow.test.tsx` (PWA), `workoutFlow.test.tsx` (apka)
- [~] EI2 „Zobacz historię”: ostatnia i najlepsza seria na każdej siłowni i wcześniejsze treningi: `ExerciseHistoryModal.test.tsx` (PWA), `workoutFlow.test.tsx` (apka)

## EJ. Motywy i timery (D-193)

- [~] EJ1 „Gotowe” pod motywami, zawsze widoczne: `ThemePicker.test.tsx` (PWA), `settings.test.tsx` (apka)
- [~] EJ2 Ramka czasu treningu i timera: obejrzane w PWA przy 390 i 360 px; apka na urządzeniu niesprawdzona

## EK. Własne zdjęcie w menu ćwiczenia (D-195)

- [~] EK1 „⋯” ma „Moje zdjęcie” tylko w treningu z siłownią, a okno zdjęć już go nie ma: `GymPhoto.test.tsx` (oba); apka na urządzeniu niesprawdzona

## EL. Poprawka ciężaru na nowej maszynie (D-196)

- [~] EL1 Po serii daleko od zakresu „Spróbuj” albo „Lżej” z nowym ciężarem: `progressTip.json`, `machineUi.test.tsx` (oba); apka na urządzeniu niesprawdzona

## EM. Łączenie wpisanych nazw siłowni (D-197)

- [~] EM1 „Połącz siłownie” tylko przy ręcznie wpisanych nazwach, łączy wszystkie treningi danej nazwy: `typedGyms.json`, `TypedGymsRow.test.tsx` (PWA), `typedGymsRow.test.tsx` (apka); apka na urządzeniu niesprawdzona

## EN. Ustawienia podpowiedzi na koncie (D-198)

- [~] EN1 Zmiana w jednym kliencie trafia do drugiego, bez internetu czeka: `hintSettings.json`, `AuthContext.test.tsx` (PWA), `syncHints.test.ts` (apka); apka na urządzeniu niesprawdzona

## EO. Krótsze menu ćwiczenia (D-200)

- [~] EO1 Rzadkie akcje pod „Więcej”, strzałka wraca, jedna rzadka stoi od razu w menu: `WorkoutItemHeader.test.tsx` (PWA), `WorkoutItemCard.test.tsx` (apka); apka na urządzeniu niesprawdzona

## EP. Start z kafelkami (D-201)

- [~] EP1 Pod dzisiejszym treningiem kafelki: inny dzień planu, podpowiedź, ciekawostka, waga, wiedza, po treningu „Zobacz trening” (zmienia CV1, DW1): `HomeScreen.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] EP2 Artykuł jako pasek tylko poza treningiem, nowy najwyżej raz na tydzień (zmienia DW2): `articles.json` (`timeToRead`, `start`), `HomeScreen.test.tsx` (oba)

## EQ. Talerze na sztangę (D-202)

- [~] EQ1 Po włączeniu w Ustawieniach pod wyborem serii widać talerze na stronę, dotknięcie zmienia gryf: `plates.json`, `PlatesLine.test.tsx` (oba); apka na urządzeniu niesprawdzona

## ER. Serie rozgrzewkowe (D-203)

- [~] ER1 Po włączeniu w Ustawieniach panel serii ma przełącznik „Rozgrzewka”; na liście „R” i bez numeru: `WarmUpSet.test.tsx` / `warmUpSet.test.tsx`; apka na urządzeniu niesprawdzona
- [x] ER2 Rozgrzewka nie liczy się do wyników: `warmUp.json` (oba), `warmUp.itest.ts` (serwer)

## ES. Inny oddział tej samej sieci (D-204)

- [~] ES1 Pytanie „Ta sama maszyna?” w karcie ćwiczenia: `machineUi.test.tsx` (oba), `machineSetups.json`; apka na urządzeniu niesprawdzona
- [x] ES2 Siłownie o tej samej nazwie mają ulicę: `gymSearch.json` (oba)

## ET. Link do treningu (D-205)

- [~] ET1 „Udostępnij”: utwórz, wyślij i wyłącz link, obok zdjęcie: `share.test.tsx` / `sharePanel.test.tsx`; apka na urządzeniu niesprawdzona
- [x] ET2 Strona publiczna pokazuje tylko uzgodnione dane: `share.itest.ts` (serwer)

## EU. Więcej artykułów (D-206)

- [~] EU1 18 artykułów w czterech częściach, te same teksty i źródła: `articles.json`, `knowledge.test.tsx` (oba); apka na urządzeniu niesprawdzona

## EV. Zapas powtórzeń (D-207, D-208)

- [~] EV1 Seria z zapasem 2, zmiana przyciskiem przy serii: `ReserveSet.test.tsx` / `reserveSet.test.tsx`; apka na urządzeniu niesprawdzona
- [x] EV2 Podpowiedzi z zapasem: `progression.json` (oba)

## EW. Zdjęcie treningu z każdą serią (D-210)

- [x] EW1 Te same teksty i układ: `shareCard.json` (oba)
- [~] EW2 Podgląd i wysłanie: `WorkoutSummaryModal.test.tsx` (oba), `sharePanel.test.tsx`; rysunek i logo w apce na urządzeniu niesprawdzone

## EX. Bez animacji przy oszczędzaniu energii (D-211)

- [~] EX1 Tryb niskiego zużycia energii wyłącza ruch: `calm.test.ts` / `still.test.tsx`; na telefonie niesprawdzone

## EY. Rekord na maszynie przez przelicznik (D-212)

- [x] EY1 Ta sama reguła w historii, podsumowaniu i w trakcie treningu: `workoutRecords.json`, `summaryRecords.json`, `recordSet.json` (oba)

## EZ. Maszyna z innego oddziału i strona siłowni (D-213, D-214)

- [~] EZ1 Pytanie i lista maszyn sieci: `machineSetups.json`, `machineUi.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] EZ2 Link pod wybraną siłownią: `GymPicker.test.tsx` / `gyms.test.tsx`; apka na urządzeniu niesprawdzona

## FA. Historia, artykuły i nazwy na Starcie (D-215)

- [~] FA1 „Edytuj trening”: nazwa, data, czas, siłownia i notatki w jednym trybie z ćwiczeniami i seriami (D-215, D-228): `WorkoutSummaryCard.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FA2 Rysunki artykułów: `articles.json` (oba); apka na urządzeniu niesprawdzona

## FB. Moje maszyny (D-216)

- [~] FB1 Lista, nazwa, zdjęcie i ćwiczenia maszyny: `myMachines.json`, `MyMachinesScreen.test.tsx`, `machines.test.tsx`; apka na urządzeniu niesprawdzona
- [~] FB2 Wybór maszyny na treningu i pytanie o ten sam ciężar: `machineUi.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FB3 Zakładka „Maszyny” ćwiczenia: `StatsExerciseDetailScreen.test.tsx`, `stats.test.tsx`; apka na urządzeniu niesprawdzona
- [~] FB4 Nowa maszyna bez okna, pytanie po pierwszej serii i samonaprawa „Tak”: `machineUi.test.tsx` (oba), `machineRatio.json`, `machineSetups.json`; apka na urządzeniu niesprawdzona

## FC. Gotowe maszyny (D-218)

- [~] FC1 Wybór gotowej maszyny na treningu i w oknie maszyny: `myMachines.json` (`ready`), `machineUi.test.tsx` (oba), `MyMachinesScreen.test.tsx`, `machines.test.tsx`; apka na urządzeniu niesprawdzona
- [~] FC2 Maszyna bez nazwy sama bierze gotową (D-219): `myMachines.json` (`defaultReady`), `nameByReady.test.ts`, `machineUi.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FC3 Marka maszyny, podpowiedzi po marce i linijka na karcie zamiast okna (D-220): `myMachines.json` (`brand`), `machineUi.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FC4 Filtr ćwiczeń z ciałem, narysowana sztanga, listy w menu ćwiczenia i oknie maszyny (D-221): `plates.json` (`drawn`), `ExerciseList.test.tsx`, `exercises.test.tsx`, `PlatesLine.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FC5 Karta dnia, tydzień i jeden artykuł na Starcie (D-222): `dayCard.json`, `HomeScreen.test.tsx`, `LiftedFact.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FC6 Ustawienia treningu z konta, klucz po kluczu (D-223): `trainingSettings.json`, `AuthContext.test.tsx` (PWA), `syncHints.test.ts` (apka); apka na urządzeniu niesprawdzona
- [~] FC7 Ustawienia podopiecznego i karta „Trener zmienił ustawienia” (D-224): `personSettings.json`, `hintSettings.json` (`missing`), `clientSettings.test.tsx` (PWA), `coachPanel.test.tsx` i `coach.test.tsx` (apka); panel admina tylko w PWA; apka na urządzeniu niesprawdzona
- [~] FC8 Waga i siłownia podopiecznego oraz przełącznik zgody (D-225): `personSettings.json`, `clientSettings.test.tsx` i `coach.test.tsx` (PWA), `coachPanel.test.tsx` i `coach.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] FC9 Dolny pasek niżej (D-227): `MainLayout.test.tsx` (PWA), `WorkoutActionBar.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] FC10 Wiadomość trenera przy ćwiczeniu (D-229): `coachTip.json` i `WorkoutItemCard.test.tsx` (oba), `clientTip.test.tsx` (PWA), `coachPanel.test.tsx` i `coachTips.test.tsx` (apka); apka na urządzeniu niesprawdzona
- [~] FC11 Jeden przycisk „Filtruj” na ćwiczeniu podopiecznego (D-230): `coachPanel.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FC12 Serie i powtórzenia w planie podopiecznego (D-231): `personSets.json` i `coachPanel.test.tsx` (oba); apka na urządzeniu niesprawdzona
- [~] FC13 Bez skrótu planu, trening nazwany jak dzień (D-233, zmienia AD3, BE1, BH1, BH2): `workoutDates.json` w obu runnerach, testy w obu klientach; apka na urządzeniu niesprawdzona
- [~] FC14 Zakres powtórzeń, ta sama seria ostatnio, pytanie o pomyłkę i o trwający trening (D-236): `doubtfulSet.json`, `workoutLine.json`, `WorkoutItemCard.test.tsx` (oba), `AuthenticatedApp.test.tsx` (PWA), `plans.test.tsx` (apka); apka na urządzeniu niesprawdzona
