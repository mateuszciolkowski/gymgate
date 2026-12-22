# Trener i podopieczni: projekt

Status: do zatwierdzenia przez właściciela. Wyrósł z #419 (edycja planów innych osób przez admina).

## Po co

Właściciel układa plany innym osobom. Dziś musi wejść na ich konto albo podyktować zmiany. Chce jako trener zmieniać plan podopiecznego i śledzić jego progres, „na maksa prosto i intuicyjnie”. Podopieczny ma widzieć tylko, kto jest jego trenerem, i jednorazową informację, co się zmieniło.

## Cele

- Trener zmienia cudzy plan w edytorze, który już zna, i wysyła wszystko jednym przyciskiem.
- Podopieczny raz widzi, co zmieniło się w którym dniu, do której wersji przeszedł plan i czy zmienił się aktywny plan.
- Trener widzi treningi i postępy podopiecznego bez możliwości ich zmiany.

## Czego nie robimy

- Serii i powtórzeń w planie (decyzja właściciela, 22.12.2026).
- Jednego planu wspólnego dla wielu osób, czatu, komentarzy, płatności.
- Logowania się na cudze konto.
- Panelu admina. Wyłączanie i przywracanie kont (soft delete) to osobny, późniejszy projekt.

## Co byłoby porażką

- Podopieczny dostaje kilka wiadomości po jednej sesji edycji albo widzi elementy panelu trenera.
- Ktoś ogląda cudze treningi bez zgody tej osoby.
- Wysłanie zmian przez trenera po cichu kasuje zmianę podopiecznego, psuje trwający trening albo gubi trening zrobiony offline.

## Rozważone sposoby

1. **Plan zostaje na koncie podopiecznego, trener dostaje prawo go zmieniać (wybrany przez właściciela).** Synchronizacja, praca offline, historia i zainstalowane wersje apki działają bez zmian. Koszt: zmiana u kilku osób to kilka wysyłek.
2. Jeden plan trenera przypisany wielu osobom. Jedna zmiana dla wszystkich, ale bez zmian dla jednej osoby i z przebudową widoczności planów, synchronizacji i wersji.
3. Trener wchodzi na konto podopiecznego. Najmniej pracy, ale widzi wszystko i może przypadkiem zacząć albo usunąć trening.

## Etapy

1. **Połączenie, edycja planu, wiadomość.** Strona podopiecznego w PWA i w apce, panel trenera tylko w PWA.
2. **Postępy podopiecznego** w panelu trenera (PWA).
3. Panel trenera w apce i powiadomienia na telefon. Osobny projekt, tu tylko odnotowany.

Etapy 1 i 2 to osobne PR-y; każdy nadaje się do użycia sam.

## Etap 1

### Połączenie trenera z podopiecznym

- Trener klika „Dodaj podopiecznego” i dostaje kod oraz link do wysłania dowolnym komunikatorem. Kod jest jednorazowy i ważny 7 dni. Aplikacja nie wysyła maili i nie zdradza, czy ktoś ma konto.
- Podopieczny otwiera link (PWA) albo wpisuje kod w Ustawieniach (PWA i apka). Widzi: „Mateusz C. będzie Twoim trenerem. Zobaczy Twoje plany i treningi i będzie mógł zmieniać plany.” Przyciski „Zgadzam się” i „Nie teraz”. Bez zgody nic nie jest udostępnione.
- Jedna osoba ma najwyżej jednego trenera. Trener może mieć wielu podopiecznych. Nie można być trenerem samego siebie.
- Każda strona może się rozłączyć jednym przyciskiem z potwierdzeniem. Dostęp znika od razu; plany zostają u podopiecznego.
- Trenerem może zostać każdy, bo chroni zgoda drugiej osoby. Wejście „Podopieczni” w menu bocznym widzi tylko ten, kto ma podopiecznego lub ważne zaproszenie; pierwszy krok jest w Ustawieniach: „Zostań trenerem”.

### Panel trenera (PWA, tylko online)

- **„Podopieczni”**: lista osób z imieniem, datą ostatniego treningu, liczbą treningów w tym tygodniu i nazwą aktywnego planu. Osoby, które najdłużej nie trenowały, są na górze.
- **Osoba** ma w etapie 1 jeden widok „Plan”: jej plany, aktywny na górze. Przy planie „✎ Edytuj plan” i „Ustaw jako aktywny”, w menu „⋯” „Usuń plan” (nie przy aktywnym), a pod listą „+ Nowy plan” i „Daj jej mój plan” (kopia planu trenera na konto tej osoby).
- **Edycja** używa wyglądu i reguł ekranów „Edytuj plan” i formularza dnia, ale zmiany zbierają się w szkicu: nazwa, dni, kolejność, dzień dodatkowy, ćwiczenia, zamienniki i superserie. Na dole stale widać „Wyślij podopiecznemu” z liczbą zmienionych dni. Przed wysłaniem jest krótkie podsumowanie, takie samo, jakie zobaczy podopieczny.
- Szkic jest zapisany w przeglądarce trenera, osobno dla osoby i planu. Wyjście z niewysłanym szkicem pyta: „Wyślij i wyjdź” albo „Zostaw szkic i wyjdź”.
- W edytorze są tylko ćwiczenia wspólne i własne tej osoby. Gdy „Daj jej mój plan” zawiera prywatne ćwiczenia trenera, panel wymienia je i prosi o zamianę przed wysłaniem.

### Wysłanie

- Jedno żądanie z całym nowym stanem planu, w jednej transakcji: zapis dni, nowe i usunięte dni, najwyżej jedna nowa wersja dla wszystkich dni (reguły z ADR 069), ewentualnie ustawienie aktywnego planu i jeden wpis wiadomości. Albo zapisze się wszystko, albo nic.
- **Nowa wersja** powstaje, gdy zmieniły się ćwiczenia, ich kolejność albo zestaw dni. Sama nazwa, kolejność dni, dzień dodatkowy, zamienniki, superserie i „Ustaw jako aktywny” nie tworzą wersji, bo „Wersje planu” nie pokazałyby żadnej różnicy. Wiadomość jest wtedy bez numeru wersji.
- Wersja sprzed zmian zachowuje swój stary stan ćwiczeń. Nowy plan (także kopia) zaczyna od wersji 1.
- **Usuwanie (decyzja właściciela, 22.12.2026):** trener może usuwać dni i całe plany podopiecznego, oprócz aktywnego planu. Żeby usunąć aktywny, najpierw ustawia inny; w aktywnym musi zostać co najmniej jeden dzień. Serwer pilnuje tego sam. Usunięcie planu pyta o potwierdzenie, działa od razu (bez szkicu) i wysyła wiadomość „Trener usunął plan X”. Usunięcie działa jak dziś u samego użytkownika: treningi zostają ze wszystkimi seriami, tracą tylko powiązanie z planem.
- **Konflikt:** żądanie niesie czasy zmian dni, z którymi trener zaczął. Gdy podopieczny zmienił plan w międzyczasie, serwer odmawia, a panel pokazuje: „Plan zmienił się w trakcie edycji” z wyborem „Wczytaj aktualny plan” albo „Zastąp moją wersją”.
- Późniejsza zmiana podopiecznego jest dozwolona. Trener widzi przy planie „Zmieniony przez podopiecznego” z datą.
- **Zmiany offline podopiecznego:** zrobione przed wysłaniem przegrywają z nim. Dziś ta reguła działa tylko dla edycji planu, więc serwer stosuje ją też do nowej wersji, usunięcia planu i wyboru aktywnego planu, ale tylko względem wysyłki trenera dla tego planu. Konta bez trenera działają bez zmian.
- Zmiany offline zrobione po wysłaniu wygrywają i zastępują cały dany dzień, nawet jeśli podopieczny nie widział jeszcze wersji trenera. Trener widzi to jako „Zmieniony przez podopiecznego” i może wysłać plan ponownie.

### Co widzi podopieczny (PWA i apka)

- W Ustawieniach wiersz „Trener”: bez trenera „Mam kod od trenera”, z trenerem jego imię i „Zakończ współpracę”.
- Po otwarciu aplikacji albo po synchronizacji jedno okno „Trener zmienił Twój plan”: nazwa planu, nowa wersja, a dla każdego zmienionego dnia dodane (+) i usunięte (−) ćwiczenia, „nowa kolejność”, nowy, usunięty lub przemianowany dzień oraz zmienione zamienniki lub superserie. Gdy zmienił się aktywny plan: „Twój aktywny plan to teraz: Y”. Przyciski „OK” i „Zobacz plan”.
- Kilka nieprzeczytanych zmian to jedno okno, najnowsza na górze. Zamknięcie na jednym urządzeniu zamyka je wszędzie.
- Okno nie pojawia się w trakcie treningu, tylko po jego zakończeniu.
- **Trwający trening** zostaje na planie, z którym się zaczął: klient zapamiętuje dzień planu przy starcie i z niego podpowiada kolejne ćwiczenia, zamienniki i postęp. Pamięć jest na tym urządzeniu: trening dokończony na innym oraz starsze wersje apki podpowiadają z nowego planu. Zapisane ćwiczenia i serie się nie zmieniają.
- Serwer musi przy tym przyjąć dwie rzeczy, które dziś odrzuca: pominięcie ćwiczenia, którego nie ma już w planie, oraz trening zaczęty offline z dnia, który w międzyczasie usunięto (zapisuje go bez planu). Druga chroni przed utratą treningu także bez trenera.
- PWA po wykryciu wiadomości odświeża plany i aktywny plan, żeby okno i ekran mówiły to samo.

### Dane i dostęp

- Dwie nowe tabele, bez zmian w istniejących: powiązania (trener, podopieczny, stan, kod w postaci skrótu, ważność, daty) i wiadomości o zmianach (podopieczny, trener, plan, wersja, gotowe podsumowanie, data utworzenia i przeczytania). Podsumowanie zapisuje się przy wysłaniu, bo usunięty dzień traci swoją historię.
- Migracja tylko dodaje tabele i niczego nie wpisuje. Przed nią kopia bazy, a liczba wierszy w istniejących tabelach jest porównana przed i po.
- Wiadomości i powiązania idą zwykłym REST, nie przez synchronizację. Zmiany planu trafiają do dziennika synchronizacji przez istniejące triggery.
- Każde żądanie trenera sprawdza aktywne powiązanie na serwerze. Trener dostaje: imię i nazwisko, plany, aktywny plan, własne ćwiczenia tej osoby i jej zakończone treningi. Nie dostaje: e-maila, telefonu, wagi ciała, siłowni i maszyn, notatek, trwającego treningu.
- Usunięcie konta usuwa powiązania. Rozłączenie nie usuwa nieprzeczytanych wiadomości.
- Polityka prywatności dostaje opis udostępniania danych trenerowi.

## Etap 2: postępy

- Widok osoby ma „Plan” i „Postępy”. „Postępy” to regularność w ostatnich tygodniach, historia treningów z seriami, a po wejściu w ćwiczenie jego wykres i rekordy.
- Istniejące ekrany historii i statystyk dostają dane podopiecznego w trybie tylko do odczytu; obliczenia zostają te same. Przyciski zmian są ukryte, a serwer i tak ich nie przyjmie.
- Bez wagi ciała ćwiczenia z ciężarem własnym (podciąganie, dipy) pokazują powtórzenia i dołożony ciężar, bez szacowanego maksimum. Bez siłowni wyniki z różnych maszyn są razem. Trener może więc zobaczyć tam inne liczby niż podopieczny; ekran o tym informuje.
- Podpowiedzi progresji nie są pokazywane, bo ich ustawienia są na telefonie podopiecznego.

## Sprawdzenie

- Serwer: testy dostępu (obcy, po rozłączeniu, przed zgodą), wysłania w całości albo wcale, konfliktu, najwyżej jednej wersji i dokładnie jednej wiadomości na wysłanie, spóźnionych operacji offline oraz treningu offline z usuniętego dnia.
- Podsumowanie zmian i zamrożony plan trwającego treningu mają wspólny fixture w `shared/parity/`, testy w obu klientach.
- Przejście w przeglądarce na kopii lokalnej bazy z dwoma kontami. Wspólnej bazy dev i produkcji nie używamy do prób.
- ADR o trenerze, nowy proces w `docs/processes/`, OpenAPI, Postman, `docs/database`, PARYTET i zapis, że panel trenera jest na razie tylko w PWA.

## Zostaje dla wykonawcy

Nazwy tabel, tras i komponentów, format kodu, zajęte nazwy kopii, link otwarty przed zalogowaniem, granice tygodnia, limity żądań, rozbicie na PR-y oraz to, czy ekrany edycji dostają źródło danych z zewnątrz, czy wspólne części.
