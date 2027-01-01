# Ustawienia treningu zmieniane przez trenera i admina

Status: do akceptacji właściciela.

## Po co

Trener i admin mają móc ustawić aplikację za drugą osobę, np. włączyć jej podpowiedzi ciężaru albo zapas powtórzeń, zamiast tłumaczyć, gdzie to kliknąć.

## Cele

- Trener zmienia ustawienia treningu swojego podopiecznego (PWA i aplikacja), admin każdego konta (PWA).
- Ta osoba nadal może sama zmienić wszystko.
- Zmianę trenera widać na karcie na Starcie. O zmianie admina nie ma wiadomości, jest wpis w dzienniku admina.
- Trener widzi i zmienia wagę oraz domyślną siłownię podopiecznego, który się na to zgodził.
- Nikt nie traci ustawień, które ma dziś w telefonie.

## Czego nie robimy

- Trener nie blokuje ustawień.
- Dźwięk, wibracja, sylwetka i motyw zostają w telefonie.
- Bez powiadomień na telefon i bez okna o zmianie polityki dla obecnych użytkowników.
- Telefon, e-mail i notatki nadal są ukryte przed trenerem.
- Admin nie widzi wagi. Prośba dotyczyła podopiecznych, a dostęp admina objąłby wszystkich.

## Co można zmienić

| Grupa | Ustawienia | Gdzie są dziś |
|---|---|---|
| Podpowiedzi | włączone, wszystkie zasady, doliczanie wagi | konto |
| W treningu | zapas powtórzeń, serie rozgrzewkowe, talerze | telefon |
| Przerwa | odliczanie, czas | telefon |
| Cel i jednostki | cel tygodniowy | konto |
| Cel i jednostki | zapisywanie wagi, krok przycisków − i +, jednostka statystyk | telefon |
| Jedno ćwiczenie | zakres powtórzeń, liczba serii, podpowiedzi, czas albo powtórzenia | konto |
| Siłownia | domyślna siłownia | konto |
| Waga (tylko trener) | wpisy: dodanie, poprawienie, usunięcie | konto |

## Podejścia

1. **Osobne pole na koncie, `users.trainingSettings` (wybrane).** Migracja tylko dodaje. Nazwa mówi, co jest w środku, a podpowiedzi zostają bez zmian.
2. Dopisanie do `hintSettings`. Bez migracji, ale przerwa i talerze trafiłyby do pola o podpowiedziach.
3. Polecenia od trenera wysyłane do telefonu. Trener nie widziałby, co jest ustawione, więc odpada.

Właściciel zostawił wybór wykonawcy: ma być jak najlepiej, migracja jest w porządku, dane nie mogą zginąć.

## Jak to działa

### Ustawienia na koncie

- `trainingSettings` (JSON, może być puste) trzyma tylko to, co ktoś zmienił: `reserve`, `warmUp`, `plates`, `restEnabled`, `restSeconds`, `weightTracking`, `weightStep`, `statsUnit`. Brak klucza oznacza wartość domyślną.
- Zapis jak w ADR 149: klient wysyła tylko zmianę, serwer ją dołącza. `PATCH /api/auth/me` i nowa operacja `profile.setTrainingSettings`; `GET /api/sync/pull` oddaje pole w profilu.
- Ekrany nadal czytają kopię w telefonie, więc działają bez internetu.

### Przeniesienie z telefonu

- Decyduje każdy klucz osobno. Jest na koncie: wygrywa konto. Nie ma go: telefon wysyła swoją wartość, jeśli ktoś ją kiedyś ustawił.
- Kopia w telefonie nie jest kasowana, tylko nadpisywana wartością z konta.
- Inne konto na tym samym telefonie nie dostaje cudzych ustawień (jak w ADR 149).
- Lokalna migracja aplikacji czyści kursor synchronizacji, żeby najpierw poznała konto, a potem wysłała swoje.
- Dopóki zaktualizowana aplikacja tej osoby się nie odezwie, trener i admin widzą przy tych ustawieniach: „Jeszcze nie znamy ustawień z telefonu tej osoby”. Mogą je mimo to ustawić.

### Ekran

- W ekranie osoby nowa zakładka „Ustawienia”, ta sama u trenera i admina.
- Każdy wybór zapisuje się od razu, na miejscu, bez przycisku „Zapisz” i bez okien (zmienione po prośbie właściciela z 1.01.2027). Nieprzeczytaną kartę tego trenera serwer łączy z nową, więc jest jedna karta, nie karta za każdy przełącznik.
- Ustawienia jednego ćwiczenia są w „Postępy” → ćwiczenie.

### Zapis i wiadomość

- Jeden adres u trenera i jeden u admina: odczyt ustawień i zapis zmiany. Wspólny kod, różni się tylko sprawdzenie uprawnień i ślad, jak przy planach (`PlanEditor`).
- Całość w jednej transakcji: ustawienia, karta albo wpis w dzienniku. Wszystko albo nic.
- Karty trzyma nowa tabela `coach_settings_notices` (co, przed, po). Osobna, bo zainstalowane wersje pokazałyby nieznany rodzaj karty planu jako zmianę planu.
- `GET /api/coach/me` dostaje dodatkowe pole z tymi kartami, starsze wersje je pominą.
- Karta: „Trener zmienił ustawienia”, lista „Zapas powtórzeń: włączony”, przycisk „Akceptuj” (= widziałem).
- Gdy obie strony zmienią to samo, zostaje zmiana, która dotarła później.

### Waga i siłownia: zgoda

- `coach_links.sharesWeightAndGym`, domyślnie `false`. `true` ustawia tylko przyjęcie zaproszenia z nową treścią. Starsza aplikacja pokazuje starą treść, więc zostawia `false`.
- Nowa treść: „… będzie Twoim trenerem. Zobaczy Twoje plany, treningi, ustawienia, wagę i siłownię i może je zmieniać.” Treningów trener nadal nie zmienia, więc ostateczne zdanie ma to rozdzielić.
- Obecni podopieczni: trener od razu zmienia ustawienia treningu, a wagi i siłowni nie widzi. Widzi podpowiedź, że podopieczny może je udostępnić przełącznikiem „Trener widzi wagę i siłownię” w swoich Ustawieniach (dodane przy budowie: nowe zaproszenie wymagałoby najpierw zakończenia współpracy; tym samym przełącznikiem zgodę się cofa). Serwer pilnuje tego sam, nie tylko ekran.
- Trener wybiera siłownię z tych, które widzi podopieczny.

### Polityka prywatności

- Nowa wersja: trener widzi wagę i domyślną siłownię osób, które przyjęły zaproszenie z taką informacją; trener i admin mogą zmieniać ustawienia treningu.
- Bez okna i karty dla obecnych, zgodnie z decyzją właściciela.

## Bezpieczeństwo danych

- Migracja dodaje dwie kolumny i tabelę. Niczego nie usuwa, nie zmienia nazw i nie przepisuje wierszy.
- Kopia bazy przed wdrożeniem i porównanie liczby wierszy przed i po.
- Testy na lokalnej bazie; na dev i prod tylko konto testowe.
- Eksport danych konta obejmuje nowe pole i nowe karty.

## Ryzyka

- Punkt 10 polityki obiecuje informację o istotnych zmianach. Brak komunikatu o prawie admina do zmiany ustawień jest z tym w napięciu. Do decyzji właściciela lub prawnika.
- Zmiana działa u podopiecznego dopiero po aktualizacji aplikacji i połączeniu z internetem.

## Kolejność (osobne PR-y)

1. Ustawienia na koncie, obie aplikacje. Samo w sobie daje te same ustawienia w PWA i aplikacji.
2. Zakładka „Ustawienia” u trenera i admina, karta na Starcie, dziennik.
3. Waga i siłownia, nowa treść zaproszenia, polityka.

Każdy etap: testy w obu aplikacjach i na serwerze, wspólne przykłady w `shared/parity/`, nowe ADR (zastępuje punkt 6 ADR 074 i ostatnie zdanie decyzji ADR 149), dokumentacja bazy, API i procesów.

## Zostawione wykonawcy

Układ zakładki w ramach obecnych kart i przełączników, nazwy adresów API, dokładne brzmienie krótkich opisów.
