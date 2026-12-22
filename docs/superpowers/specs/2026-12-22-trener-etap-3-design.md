# Trener, etap 3: panel w apce i powiadomienia na telefon

Status: właściciel zlecił etap 3 bez pytań („etap 3 też chcę, byś od razu robił”). Decyzje poniżej podjął wykonawca. Rozwija `2026-12-22-trener-podopieczni-design.md`.

## Cele

- Trener robi w apce to samo, co w PWA: zaprasza, układa i wysyła plan, ogląda postępy.
- Podopieczny dostaje na telefon powiadomienie, gdy trener zmieni plan, także przy zamkniętej aplikacji.

## Czego nie robimy

- Pracy trenera offline. Szkic zostaje na telefonie, wysyłka wymaga sieci.
- Powiadomień dla trenera i ustawień rodzajów powiadomień.
- Nowych zasad: serwer, wersje, konflikt i zakres danych trenera zostają z etapów 1 i 2.

## Rozważone sposoby powiadamiania

1. **Web Push w PWA, bez treści (wybrany).** Działa na Androidzie i na iPhonie z PWA dodaną do ekranu początkowego (iOS 16.4+). Nie wymaga płatnego konta ani pośrednika. Serwer wysyła sam sygnał, a tekst jest stały i zapisany w aplikacji, więc dostawca nie widzi, kto i co zmienił.
2. Push w natywnej apce (APNs). Wymaga płatnego konta Apple Developer; na darmowym Apple ID uprawnienie push uniemożliwia podpisanie apki. Dochodzi, gdy konto będzie. Tabela urządzeń ma na to pole.
3. Expo Push Service. Jedno API na oba systemy, ale nadal wymaga konta Apple, a do tego dokłada pośrednika.

## Panel w apce

- Wejście: Ustawienia → „Zostań trenerem” / „Podopieczni” oraz „Podopieczni” w menu bocznym, gdy serwer mówi, że to trener.
- Ekrany, teksty i reguły jak w PWA: lista, osoba („Plan” i „Postępy”), edytor ze szkicem, podsumowanie, konflikt.
- Edytor używa tej samej listy ćwiczeń co formularz planu (wspólny komponent), a wybór ćwiczeń pokazuje tylko wspólne i własne tej osoby.
- „Wstecz” cofa o jeden widok (ćwiczenie → postępy, dzień → plan). Wyjście z niewysłanymi zmianami pyta: „Wyślij i wyjdź”, „Zostaw szkic i wyjdź”, „Zostań”.
- Szkic leży w pamięci telefonu, osobno dla trenera, osoby i planu. Nie przechodzi między telefonem a PWA.

## Powiadomienia

- W Ustawieniach PWA wiersz „Powiadomienia o zmianach planu” dla osoby z trenerem. O zgodę przeglądarki pyta dopiero dotknięcie tego wiersza. Na iPhonie poza ekranem początkowym wiersz mówi, co zrobić.
- Serwer zapisuje adres urządzenia przy koncie. Wylogowanie i wyłączenie go usuwają, usunięcie konta też. Adres, który dostawca uzna za nieważny, znika sam.
- Wysyłka idzie po zapisaniu zmiany. Jej błąd ani opóźnienie nie wpływa na odpowiedź dla trenera.
- Tekst: „Trener zmienił Twój plan”. Dotknięcie otwiera aplikację, a szczegóły pokazuje istniejące okno.
- Serwer bez kluczy VAPID nie proponuje powiadomień.
- Adres musi być `https` i należeć do znanego dostawcy (Google, Apple, Mozilla, Microsoft), żeby serwer nie wysyłał żądań pod dowolny adres.
- Polityka prywatności opisuje adres urządzenia i dostawców powiadomień.

## Sprawdzenie

- Testy obu klientów i wspólny fixture `coachChanges.json`; testy serwera: zapis, wylogowanie, cudze konto, nieważny adres, błąd dostawcy.
- Apka na symulatorze, jeśli się uruchomi; PWA w przeglądarce na lokalnej bazie. Dostarczenie na prawdziwy telefon sprawdza właściciel.
