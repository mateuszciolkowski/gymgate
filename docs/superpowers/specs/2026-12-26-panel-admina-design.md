# Panel admina: plan (#419)

Status: wszystkie etapy zbudowane (ADR 107, 108, 110). Inaczej niż w planie: waga i notatki są ukryte zawsze, bez „Pokaż”; gotowych planów i ćwiczeń nie da się ukryć; admin nie dostaje pliku z danymi osoby.

## Po co

Właściciel układa plany innym i pilnuje aplikacji. Dziś musi prosić o kod trenera, logować się na cudze konto albo grzebać w bazie. Panel ma pozwolić zrobić to samo z telefonu i z przeglądarki, w kilku dotknięciach, bez ryzyka dla danych.

Ze zgłoszenia #419: edycja planów konkretnej osoby, podgląd jej treningów i całego konta, „udawanie” użytkownika, usuwanie kont.

## Co jest dzisiaj

- Konto ma pole `isAdmin`, a serwer sprawdza je przy każdym żądaniu w bazie.
- Admin może już zmieniać gotowe plany, wspólne ćwiczenia i publiczne siłownie, ale rozrzucone po zwykłych ekranach.
- Moduł trenera (ADR 074) ma gotowy podgląd treningów innej osoby i edytor jej planu z ochroną przed nadpisaniem. Działa tylko za zgodą podopiecznego.
- Usuwanie konta istnieje, ale wymaga hasła tej osoby.

## Jak to wygląda

Wiersz **„Panel admina”** w Ustawieniach, widoczny tylko dla admina. Na telefonie jedna kolumna, na komputerze lista po lewej i szczegóły po prawej. Te same przyciski, karty i motywy co w reszcie aplikacji.

**Trzy zakładki:**

| Zakładka | Co widać | Co można zmienić |
|---|---|---|
| **Osoby** | Szukanie po imieniu lub e-mailu; przy osobie ostatni trening i liczba treningów | wejście w osobę |
| **Gotowe** | Gotowe plany, wspólne ćwiczenia ze zdjęciami, publiczne siłownie | dodać, zmienić, ukryć |
| **Dziennik** | Kto, co i kiedy zmienił w panelu | nic, tylko podgląd |

**Ekran osoby:**

1. Na górze imię, e-mail, od kiedy trenuje, ostatni trening.
2. **Plany**: otwórz, zmień ćwiczenia i dni, dodaj gotowy, ustaw jako aktywny, usuń. To edytor trenera.
3. **Treningi i statystyki**: podgląd.
4. **Zobacz jak ta osoba**: cała aplikacja jej oczami, tylko do odczytu, z paskiem „Oglądasz jako Ania · Zakończ”.
5. **Konto**: popraw imię lub e-mail, wyślij link do zmiany hasła, wyloguj wszędzie.
6. **Usuń konto**: osobno na dole, na czerwono.

Osoba, której plan zmienił admin, dostaje w aplikacji tę samą kartę „Plan zmieniony” co od trenera.

## Zasady bezpieczeństwa

- Serwer sprawdza uprawnienia przy każdym żądaniu; ukryty przycisk to za mało.
- Każda zmiana trafia do dziennika: kto, komu, co, przed i po. Dziennika nie da się zmienić z panelu.
- „Zobacz jak ta osoba” nie wydaje jej sesji. Serwer przyjmuje wtedy tylko odczyt, więc nie da się przypadkiem zacząć ani skasować treningu.
- Hasła nikt nie widzi ani nie ustawia, jest tylko link na e-mail tej osoby.
- Zmiana planu używa ochrony z ADR 074: jeśli ktoś w tym czasie zmienił plan, panel pokazuje to zamiast nadpisywać.
- Usunięcie konta: najpierw plik z danymi tej osoby, potem 14 dni blokady z możliwością cofnięcia, dopiero potem trwałe usunięcie. Potwierdzenie przez wpisanie e-maila. Admin nie usunie siebie ani innego admina.
- Gotowy plan lub ćwiczenie, z którego ktoś korzysta, można tylko ukryć.
- Uprawnień admina nie nadaje się z panelu.

## Sposoby budowy

| Sposób | Plusy | Minusy |
|---|---|---|
| **A. Panel wewnątrz PWA (polecam)** | Od razu na telefonie i komputerze; używa gotowego edytora, kart i logowania | Kod panelu jest w tej samej aplikacji, więc ładujemy go tylko adminowi |
| B. Osobna strona, np. admin.… | Pełne oddzielenie | Drugie logowanie, wygląd i wdrożenie do utrzymania |
| C. Gotowe narzędzie do bazy | Najszybciej | Omija synchronizację i zasady aplikacji, łatwo zepsuć dane; źle działa na telefonie |

W apce na iPhone'a panelu nie ma: admin otwiera tam PWA. To wyjątek od zasady „w obu klientach”, do zapisania w `DECYZJE.md`.

## Etapy

Każdy etap to osobna zmiana, którą można wydać i używać samą.

1. **Podgląd.** Zakładka Osoby, ekran osoby, treningi i plany bez zmian. Dziennik zapisuje otwarcia.
2. **Plany osoby.** Edytor, gotowy plan dla osoby, aktywny plan, powiadomienie.
3. **Gotowe.** Plany, ćwiczenia ze zdjęciami i siłownie w jednym miejscu.
4. **Zobacz jak ta osoba** i zakładka Dziennik.
5. **Konto i usuwanie.** Na końcu, bo dotyczy prawdziwych danych.

## Dane i API

- Nowa tabela dziennika i pole „do usunięcia od” przy koncie. Obie zmiany tylko dodają, stare wersje apki działają dalej.
- Nowe adresy `/api/admin/*` za jednym sprawdzeniem `isAdmin`. Obecne adresy się nie zmieniają.
- Zmiany planów idą przez istniejący serwis, więc trafiają do synchronizacji.

## Ryzyka

- **Prywatność.** ADR 074 nie pokazuje trenerowi e-maila, wagi ani notatek; admin zobaczyłby więcej. Przed etapem 1 trzeba dopisać do polityki prywatności, że administrator może zajrzeć na konto, żeby pomóc lub naprawić błąd. Treść warto dać do sprawdzenia prawnikowi.
- **Przejęte konto admina** daje dostęp do wszystkich. Dlatego przed zmianą konta i usunięciem panel prosi o hasło admina jeszcze raz.
- **Jedna baza dla dev i produkcji.** Panel na dev zmieniałby prawdziwe dane, więc testy idą na lokalnej bazie.

## Czego nie robimy

- Serii i powtórzeń w planach (decyzja właściciela).
- Zmieniania cudzych zapisanych treningów.
- Wysyłania wiadomości, płatności, wielu poziomów uprawnień.

## Co założyłem sam

- Panel jest dla jednej osoby, czyli właściciela.
- „Udawanie” jest tylko do odczytu; plan zmienia się na ekranie osoby.
- Waga i notatki są ukryte, dopóki admin nie dotknie „Pokaż”; to też trafia do dziennika.
- 14 dni na cofnięcie usunięcia konta.
