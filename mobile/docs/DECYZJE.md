# Rejestr decyzji

Decyzje podjęte samodzielnie w trakcie migracji oraz świadome odstępstwa od zachowania PWA. Decyzje właściciela (D1–D6) są w `MIGRACJA_MOBILE.md`, sekcja 0. Każdą pozycję właściciel może zmienić; do tego czasu obowiązuje.

Format: numer, data, decyzja, powód, skutek.

## Architektura

**D-01 (2026-11-15) Operacje domenowe zamiast różnic wierszy.** Outbox przechowuje operacje typu „dodaj serię”, a serwer wykonuje je przez istniejące reguły. Powód: statystyki, przenoszenie notatek i historia planów muszą działać identycznie dla apki i PWA. Skutek: nowy typ zmiany w apce wymaga nowej operacji po obu stronach.

**D-02 (2026-11-15) Osobne endpointy `/api/sync/*` i `/api/auth/mobile/*`.** Stare endpointy pozostają wyłącznie dla PWA i nie zmieniają kształtu. Powód: zasada ciągłości działania.

**D-03 (2026-11-15) Dziennik zmian zapisują wyzwalacze PostgreSQL, nie kod aplikacji.** Powód: zero zmian w istniejących ścieżkach zapisu, a dziennik obejmuje też zapisy PWA, kaskady i seedy. Ryzyko: błąd w wyzwalaczu przerwałby zapis PWA; ograniczone prostotą funkcji i testami integracyjnymi każdej tabeli. Wycofanie: usunięcie wyzwalaczy i tabeli, bez wpływu na dane.

**D-04 (2026-11-15) Kursor pobierania oparty na granicy migawki transakcji.** Powód: samo porównanie `updatedAt` albo numeru wpisu gubi zmiany zatwierdzone równolegle. Skutek: długo otwarta transakcja w bazie opóźnia (nie gubi) dostarczenie nowszych zmian.

**D-05 (2026-11-15) Statystyki liczone lokalnie, niepobierane z serwera.** Odstępstwo od zdania zlecenia „wynik serwera zastępuje lokalnie policzony”. Powód: jedno źródło prawdy na urządzeniu, natychmiastowa reakcja offline, brak migotania wartości po synchronizacji. Zabezpieczenie: test parytetu porównuje wyniki lokalne z endpointami statystyk na tych samych danych.

**D-06 (2026-11-15) Historia planu pozostaje pobierana na żądanie, z kopią offline.** Plany są edytowalne offline (D3), ale wersje historii tworzy serwer. Offline modal pokazuje ostatnio pobraną historię z adnotacją; zmiany niewysłane pojawią się w historii po synchronizacji.

**D-07 (2026-11-15) Bez NativeWind; typowany obiekt motywu.** Powód: PWA używa zmiennych CSS i wartości w pikselach w stylach inline, które mapują się 1:1 na obiekt motywu; mniej warstw i ryzyka przy 12 motywach.

**D-08 (2026-11-15) Gest szuflady tylko na ekranach zakładek.** Na ekranach podrzędnych lewa krawędź należy do systemowego gestu cofania iOS. W PWA szuflada otwierała się gestem wszędzie; od D-111 tylko przyciskiem ☰.

**D-09 (2026-11-15) Dolny pasek widoczny na ekranach podrzędnych.** Jak w PWA; realizowany jako nakładka nad natywnym stosem.

## Odstępstwa od zachowania PWA

**D-10 (2026-11-15) Potwierdzenie usunięcia ćwiczenia mówi o skutkach.** PWA pyta tylko „Czy na pewno chcesz usunąć ćwiczenie "{nazwa}"?”, a serwer kasuje je kaskadowo z historii treningów i planów. Apka dopisuje do pytania, w ilu treningach i planach ćwiczenie występuje. Powód: nieodwracalna utrata danych bez ostrzeżenia.

**D-11 (2026-11-15) Naprawa B1 po stronie backendu.** Edycja szczegółów treningu w PWA nie działa online, bo modal wysyła samą datę. Backend zacznie przyjmować zarówno pełny znacznik czasu, jak i samą datę. Zmiana zgodna wstecznie, naprawia produkcyjne PWA bez dotykania `frontend/`. Do potwierdzenia przez właściciela przed wdrożeniem (wchodzi w punkt kontrolny D2).

**D-12 (2026-11-15) Błędy planów pokazują powód z serwera** (naprawa B3).

**D-13 (2026-11-15) Pominięcie ćwiczenia z planu jest zwykłą operacją w kolejce** (naprawa B4).

**D-14 (2026-11-15) Wylogowanie i „Odśwież pamięć podręczną” nie gubią niewysłanych zmian** (naprawa B6): odświeżenie najpierw wysyła kolejkę; wylogowanie przy niepustej kolejce pyta użytkownika.

**D-15 (2026-11-15) Dane lokalne rozdzielone per konto** (naprawa B7).

**D-16 (2026-11-15) Jeden licznik czasu treningu.** Pastylka w dolnym pasku używa tej samej funkcji co ekran treningu, z regułą porzuconego treningu (naprawa B10).

**D-17 (2026-11-15) Poprawna odmiana liczebników.** „1 seria / 2 serie / 5 serii”, „1 ćwiczenie / 2 ćwiczenia / 5 ćwiczeń / 22 ćwiczenia”. PWA odmienia błędnie w kilku miejscach.

**D-18 (2026-11-15) Wyszukiwanie ćwiczeń dopasowuje polskie nazwy grup mięśniowych.** PWA dopasowuje angielskie wartości enum.

**D-19 (2026-11-15) Czytelny komunikat przy braku sieci na ekranie logowania** zamiast surowego błędu przeglądarki: „Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.”

**D-20 (2026-11-15) Walidacja imienia i nazwiska (min. 2 znaki) i formatu e-mail po stronie apki** z tekstami serwera. PWA pokazuje w tym przypadku ogólne „Validation failed”.

**D-21 (2026-11-15) Baner nowej wersji nie ma odpowiednika.** Aktualizacje apki dostarcza sklep.

**D-22 (2026-11-15) Brak pull-to-refresh.** PWA go nie ma (wyłącza gest przeglądarki); odświeżanie ręczne tylko z Ustawień, a synchronizacja w tle jest automatyczna.

**D-23 (2026-11-15) Pola da się wyczyścić.** Nazwa treningu, siłownia i opis ćwiczenia mogą zostać opróżnione. Od #190 robi tak też PWA: przy edycji wysyła pusty tekst (REST przyjmuje `""`), a nie pomija pola.

**D-24 (2026-11-15) Dialog porzuconego treningu zachowuje się jak w PWA**, czyli pozwala zakończyć trening bez sprawdzania reguł zakończenia (B9). Powód: to ratunkowe zamknięcie zapomnianego treningu; blokada zmusiłaby użytkownika do sztucznego dodawania serii.

**D-25 (2026-11-15) Przy wielu wersjach tego samego czasu trwania zachowujemy formaty PWA** („1h 5min” na ekranie treningu, „1h 5m” na liście). Powód: parytet; ujednolicenie byłoby zmianą wyglądu bez zysku funkcjonalnego.

**D-26 (2026-11-15) Zakładka planów zachowuje nazwę „Built-in”.** Jak w PWA. Nieaktualne od 2026-12-08: w obu klientach zakładka nazywa się „Gotowe” (teksty dla użytkownika są po polsku).

## Fundament apki (Etap 3)

**D-35 (2026-11-15) Node 24 dla `mobile/`.** Expo SDK 58 nie działa na Node 20; backend i frontend zostają na Node 20, CI apki używa 24.

**D-36 (2026-11-15) Wybór motywu zapisywany w `expo-sqlite/kv-store`**, bez dodatkowej biblioteki magazynu.

**D-37 (2026-11-15) Fonty z pakietów `@expo-google-fonts`.** `@fontsource` z PWA dostarcza tylko woff, a React Native wymaga TTF; kroje i wagi te same.

**D-38 (2026-11-15) Reguła ESLint `array-type` wyłączona**, żeby kod przenoszony z PWA (`Array<T>`) kopiować bez zmian.

**D-39 (2026-11-15) Ikona apki tymczasowo z `frontend/public/pwa-512x512.png`**; docelowa ikona i splash w Etapie 13.

## Backend: `pull`, sesje mobilne, usuwanie konta (zadania 4.5–4.8)

**D-40 (2026-11-15) `resyncRequired` według wieku kursora.** Kursor niesie czas wydania; starszy niż 90 dni wymusza pełne pobranie. Powód: numery wpisów dziennika mają naturalne luki, więc porównanie z najstarszym wpisem nie odróżnia luki od wyczyszczenia.

**D-41 (2026-11-15) Czyszczenie przy starcie serwera i co 24 h:** `sync_changes` i `sync_operations` starsze niż 90 dni, tokeny odświeżania wygasłe lub unieważnione ponad 30 dni temu.

**D-42 (2026-11-15) `refresh_tokens.familyId`.** Dodatkowa kolumna względem planu, potrzebna do unieważniania całej rodziny tokenów.

**D-43 (2026-11-15) Błędne hasło przy usuwaniu konta zwraca 403**, nie 401, bo klienci traktują 401 jako wygasłą sesję.

**D-44 (2026-11-15) Konta o identyfikatorze "1" nie da się usunąć** (403): jest właścicielem globalnego katalogu ćwiczeń, który zniknąłby kaskadowo.

**D-45 (2026-11-15) Powtórzone odświeżenie starym tokenem może zostawić dwa ważne następniki** do czasu wygaśnięcia. Przyjęte dla prostoty rotacji odpornej na zgubioną odpowiedź.

## Interfejs apki (zadania 3.5–3.6)

**D-46 (2026-11-15) Nagłówki w DM Sans, tak jak faktycznie renderuje je PWA.** Klasa `font-barlow` nie generuje w PWA żadnego CSS (Tailwind 4 pomija `tailwind.config.js`), więc tekst wyświetla się w DM Sans i tak wyglądają zrzuty wzorcowe. Apka odwzorowuje stan widoczny, nie zamierzony. Do decyzji właściciela: zostać przy parytecie czy przejść na prawdziwy Barlow.

**D-47 (2026-11-15) Tekst błędu pustego pola: „Wypełnij to pole”.** PWA polega na dymkach walidacji przeglądarki; apka pokazuje błąd pod polem.

**D-48 (2026-11-15) Szufladę zamyka też przeciągnięcie po samym panelu**, a progi liczone są od rzeczywistej szerokości panelu (min. z 82% ekranu i 330), nie od stałej 330.

## Ekran treningu (Etap 9)

**D-49 (2026-11-15) Szkic serii otwiera się automatycznie tylko po dodaniu ćwiczenia.** Ponowne rozwinięcie pustej karty pokazuje „Brak zapisanych serii.” i „+ Dodaj serię”. Tak faktycznie zachowuje się PWA (wzorzec 21): jej szkic z montowania kasuje własny efekt.

**D-50 (2026-11-15) Baner planu według kodu PWA, nie `CLAUDE.md`:** „Kolejne z planu” + nazwa ćwiczenia i przycisk „Pomiń”.

**D-51 (2026-11-15) Baner odrzuconych zmian:** „Zamknij” ukrywa go do końca sesji; dotknięcie listy otwiera alert z powodami z serwera i „Odrzuć zmiany”; „Ponów” ponownie kolejkuje pojedyncze odrzucenia, a pomija zmiany obiektów usuniętych na innym urządzeniu.

**D-52 (2026-11-15) Odmiana „1 zalogowana seria / 2 zalogowane serie / 5 zalogowanych serii”** (rozszerza D-17; PWA nie odmienia).

**D-53 (2026-11-15) Zmiana daty w szczegółach treningu zachowuje pierwotną godzinę.**

## Ćwiczenia (Etap 7)

**D-54 (2026-11-16) Potwierdzenie usunięcia ćwiczenia podaje skutki:** „Zniknie też z historii: treningi: N, plany: M.” (wykonanie D-10).

**D-55 (2026-11-16) Wybór partii mięśniowej to pole otwierające listę w modalu** zamiast natywnego `<select>`; partie wybrane w innych polach są nieaktywne.

**D-56 (2026-11-16) Pola nazwy i opisu ćwiczenia mają wyłączoną autokorektę.** Dodane dla stabilności Maestro; do cofnięcia, jeśli właściciel woli autokorektę.

**D-57 (2026-11-16) Etykiety dostępności „Edytuj ćwiczenie” / „Usuń ćwiczenie”** na karcie (PWA: „Edytuj” / „Usuń”).

**D-58 (2026-11-16) Brak stanu „Ładowanie ćwiczeń...”:** lista czyta lokalną bazę synchronicznie, a pierwsze pobranie ma własny ekran.

**D-59 (2026-11-16) Zdjęcia ćwiczeń tylko do odczytu:** ani PWA, ani protokół synchronizacji nie mają wysyłania zdjęć; apka pokazuje pobrane, z pamięcią dyskową `expo-image`.

## Plany (Etap 8)

**D-60 (2026-11-16) Plany działają offline:** tworzenie, edycja, usuwanie, duplikowanie i ulubione zapisują się lokalnie i idą przez kolejkę (PWA wymaga sieci). Znika stan „Kopiowanie…”.

**D-61 (2026-11-16) Komunikaty błędów planu z lokalnej walidacji mają brzmienie serwera** (po angielsku, np. „Plan with this name already exists”), zgodnie z D-12. Wstępna walidacja formularza używa polskich tekstów PWA.

**D-62 (2026-11-16) Historia planu offline:** kopia ostatnio pobranej historii w pamięci urządzenia, z notą „Brak połączenia — historia sprzed ostatniej synchronizacji…”. Plan utworzony offline nie ma historii do pierwszego otwarcia online. Kopie nie są usuwane po skasowaniu planu ani wylogowaniu.

**D-63 (2026-11-16) Apka wysyła `isGlobal` tylko po zmianie przez admina.** PWA wysyła je zawsze, a serwer wtedy wymusza `isPublic = true`, więc prywatny plan edytowany przez admina staje się publiczny. Błąd PWA/backendu nienaprawiony.

**D-64 (2026-11-16) Zmiana kolejności ćwiczeń w planie:** własna lista przeciągana (gesture-handler + reanimated), wiersze o stałej wysokości, dodatkowo akcje dostępności „Przesuń wyżej/niżej”.

## Statystyki (Etap 10)

**D-65 (2026-11-16) Szczegóły ćwiczenia w statystykach to osobna trasa** `/stats-exercise?id=…` z powrotem gestem; PWA trzyma to w stanie ekranu.

**D-66 (2026-11-16) „Aktualne” rozstrzyga treningi z tego samego dnia po `createdAt`, potem po id.** PWA sortuje tylko po dacie, więc kolejność zależała od API.

**D-67 (2026-11-16) Wykres rysowany w `react-native-svg`** z geometrią PWA (viewBox 100×60); czcionka osi: Menlo na iOS, `monospace` na Androidzie.

## Ustawienia i sesja (Etap 11)

**D-68 (2026-11-16) „Usuń konto” pod wylogowaniem,** z dialogiem hasła (D4). Ostrzega o utracie niewysłanych zmian; bez sieci pokazuje komunikat.

**D-69 (2026-11-16) „Odśwież pamięć podręczną” najpierw wysyła kolejkę** i podmienia dane tylko po sukcesie; potwierdzenie dopisuje „Niewysłane zmiany (n) zostaną najpierw wysłane”.

**D-70 (2026-11-16) Arkusz motywów to natywny modal,** więc zakrywa dolny pasek (w PWA pasek zostaje widoczny).

**D-71 (2026-11-16) Wylogowanie z opcją „Zachowaj dane” zostaje wylogowaniem po restarcie apki.** Wcześniej restart otwierał dane tego konta z banerem „Sesja wygasła”.

## Live Activity (Etap 12)

**D-72 (2026-11-16) Live Activity przez `expo-widgets` i `@expo/ui`.** Układ w JS, rozszerzenie generuje wtyczka przy prebuildzie, licznik to systemowy `Text(timerInterval:)`, więc tyka bez apki. Bez powiadomień push.

**D-73 (2026-11-16) Porzucony trening:** `staleDate` = ostatnia aktywność + 2 h; system sam przełącza widok na „Trening wstrzymany” z zatrzymanym czasem. Gdy trening jest porzucony już przy wysyłaniu treści, apka ustawia `abandoned: true` bez `staleDate`, bo aktywność przeterminowana na starcie nie jest wyświetlana.

**D-74 (2026-11-16) Bez push aktywność zmienia się i kończy tylko przy działającej apce.** Trening zakończony w PWA zamknie ją dopiero przy następnej synchronizacji z żywą apką; inaczej wygasa po limicie systemowym (około 8 h + do 4 h na ekranie blokady). Wylogowanie kończy aktywność.

**D-75 (2026-11-16) Android odłożony:** wymaga własnego modułu Kotlin (usługa pierwszoplanowa, powiadomienie z chronometrem), którego bez Android SDK nie da się zbudować ani sprawdzić. `createLiveActivity` ładowane leniwie tylko na iOS (na Androidzie w SDK 58 rzuca wyjątek przy imporcie).

## Po pierwszych testach na telefonie

**D-76 (2026-11-22) Lista ćwiczeń planu w treningu (tylko apka, na życzenie właściciela).** Stuknięcie w „Plan x/y” na ekranie aktywnego treningu otwiera listę ćwiczeń planu ze stanem (dodane / następne / pominięte); każde niedodane, także pominięte, można dodać poza kolejnością. „Kolejne z planu” dalej proponuje pierwsze pozostałe. PWA tego nie ma; do dodania, jeśli właściciel zechce.

## Niezawodność apki (audyt kodu, bez zmian w protokole)

**D-77 (2026-12-04) Operacja, której serwer uparcie nie przyjmuje, trafia do odrzuconych zmian.** Błąd obciążający paczkę (4xx poza 401/408/429, 500, odpowiedź bez wyników) dzieli paczkę na pół aż do pojedynczej operacji; gdy ta zawiedzie sama 3 razy z błędem 4xx, a pobranie w tym samym cyklu się udało (serwer działa), dostaje kod `push_failed` i pojawia się w banerze z „Ponów” i „Odrzuć zmiany”. Błąd 5xx i odpowiedź bez wyników nigdy nie odkładają operacji: zostaje pierwsza w kolejce i jest ponawiana ze zwykłym odstępem (błąd serwera odpowiadający 500 na każde wysłanie zamieniłby inaczej całą kolejkę w odrzucone zmiany). Brak sieci, timeout, 429 i 502–504 niczego nie liczą. Paczka ma najwyżej 60 kB. Pobieranie działa także po nieudanym wysłaniu; tylko „Odśwież pamięć podręczną” nadal czeka na czyste wysłanie (D-69). Powód: jedna zła operacja blokowała kolejkę i pobieranie na zawsze. PWA ma własną kolejkę i tego mechanizmu nie ma.

**D-78 (2026-12-04) Zegar apki nie cofa się.** Poprawka czasu liczona jest od środka żądania, a ostatni wydany znacznik `at` jest zapisywany (`sync_state.last_issued_at_ms`, migracja lokalna 0001); kolejny jest zawsze późniejszy. Zapisany znacznik wyprzedzający czas o ponad minutę jest pomijany (zły zegar telefonu sprzed synchronizacji). Powód: po wolnej odpowiedzi nowsza poprawka serii dostawała wcześniejszy czas i przegrywała na serwerze jako `superseded`.

**D-79 (2026-12-04) Rekord z odrzuconym utworzeniem zostaje na urządzeniu przy pełnym odświeżeniu,** dopóki użytkownik nie wybierze „Ponów” albo „Odrzuć zmiany”. Odrzucenie usuwa też niewysłane operacje ćwiczeń i serii tego rekordu.

**D-80 (2026-12-04) Nieudany odczyt sesji przy starcie to ekran „Spróbuj ponownie”, nie wylogowanie.** Ponowienie także po powrocie apki na pierwszy plan. Klucze w Keychain mają dostępność „po pierwszym odblokowaniu” (przycisk Live Activity budzi apkę przy zablokowanym telefonie). Profil zapisuje się już przy logowaniu, a baza otwiera się po zapisanym identyfikatorze konta. Błąd renderowania ekranu pokazuje ten sam ekran (`ErrorBoundary` routera) zamiast zamykać apkę.

## Samoobsługa konta

**D-81 (2026-12-04) Eksport danych tylko w PWA.** PWA pobiera plik JSON (`GET /api/auth/export`); apka nie ma własnego eksportu (zapis i udostępnianie pliku wymagałyby nowych zależności). Wiersz „Pobierz moje dane” w ustawieniach otwiera PWA (`WEB_URL`) w przeglądarce systemowej; użytkownik loguje się tam i pobiera plik w ustawieniach.

**D-82 (2026-12-04) Profil, hasło i adres e-mail zmienia się tylko online, poza kolejką.** Żądania idą prosto do serwera przez moduł sesji (`PATCH /api/auth/me`, `change-password`, `change-email`), bez wpisu w outboxie; offline wiersze są wyłączone z komunikatem. Powód: zmiana hasła i adresu wymaga hasła i natychmiastowej odpowiedzi serwera (403, 409), a hasła nie wolno trzymać w kolejce. Po zapisie profilu lokalny wiersz `profile` jest aktualizowany od razu z odpowiedzi; zmiany z innego urządzenia (także potwierdzony nowy adres) przychodzą przez `pull`, a stan sesji odświeża się po każdej udanej synchronizacji.

**D-83 (2026-12-04) Zmiana hasła w apce zachowuje tę sesję.** Apka wysyła swój token odświeżania; serwer wylogowuje pozostałe sesje, a zwrócony token dostępu (1 h) zastępuje zapisany, z tą samą kontrolą generacji sesji co odświeżanie. Bez zapisanego tokenu odświeżania żądanie nie jest wysyłane (wylogowałoby też to urządzenie). Błędne obecne hasło (403) nie zmienia sesji.

**D-84 (2026-12-04) Reset hasła i potwierdzenie adresu bez ekranów w apce.** Linki z wiadomości otwierają strony PWA w przeglądarce; apka nie ma głębokich linków ani formularza nowego hasła. Po resecie apka dostaje 401 na token i na odświeżenie i przechodzi w istniejący stan „zaloguj się ponownie” (dane i kolejka zostają). Adresy stron prawnych i PWA pochodzą z jednej stałej `WEB_URL` (`EXPO_PUBLIC_WEB_URL`, domyślnie `https://gymgate.vercel.app`); wersja regulaminu wysyłana przy rejestracji to `TERMS_VERSION`.

## Otwarte, do rozstrzygnięcia w trakcie

- Biblioteka przeciągania w formularzu planu (Etap 8).
- Arkusze dolne: natywna prezentacja routera czy biblioteka (Etap 3).
- Rozwiązanie powiadomienia na Androidzie: własny moduł czy gotowa biblioteka (Etap 12).

## Backend: `POST /api/sync/push` (zadania 4.3–4.4)

**D-27 (2026-11-15) Jedna transakcja na operację przez kontekst asynchroniczny.** Repozytoria używają `db()` z `config/txContext.ts`; poza modułem sync to zwykły klient Prisma, więc ścieżki PWA działają jak dotąd. Powód: istniejące serwisy wołane pod blokadą wiersza użytkownika zakleszczałyby się na własnej blokadzie. Odrzucona operacja jest wycofywana w całości, a odrzucenie zapisuje osobna mała transakcja.

**D-28 (2026-11-15) Format odpowiedzi `push` zgodny z konwencją repo:** `{ success, data: { serverTime, results } }`, operacje płaskie `{ opId, type, at, ...pola }`. Wynik ma dodatkowe pole `code` (`validation`, `not_found`, `forbidden`, `conflict`, `bad_request`, `stale_start`, `unknown_type`).

**D-29 (2026-11-15) Powtórka operacji:** wcześniej `applied` wraca jako `duplicate`; zapisane `rejected` i `superseded` wracają bez zmian.

**D-30 (2026-11-15) Walidacja per operacja.** Błędna koperta żądania daje 400; błędne dane jednej operacji odrzucają tylko ją. Pola nazwy, siłowni, notatek i opisu przyjmują `null` (czyszczenie pola, D-23).

**D-31 (2026-11-15) Zakończenie starszego szkicu nie gasi nowszego aktywnego treningu.** Istniejący serwis czyści wskaźnik bezwarunkowo; sync przywraca go po `workout.complete` starszego treningu.

**D-32 (2026-11-15) Usunięcie nieistniejącego rekordu i `plan.unfavorite` nieistniejącego planu są sukcesem.** `item.add` z ćwiczeniem niewidocznym dla użytkownika jest odrzucane jako `not_found`; `opId` użyty przez inne konto jako `forbidden`.

**D-33 (2026-11-15) Numer serii nadaje urządzenie** (istniejący serwis ignoruje `setNumber` z żądania; ścieżka PWA bez zmian).

**D-34 (2026-11-15) Czas serwera dla danych pochodnych.** Wersje historii planu i `exercise_pending_notes.updatedAt` dostają czas serwera; czas z urządzenia dostają tylko rekordy główne.

## Potrząśnięcie otwiera „Zgłoś uwagę” (#145)

**D-35 (2026-12-10) Potrząśnięcie w PWA tylko tam, gdzie czujnik nie wymaga zgody.** Apka reaguje zawsze (iOS i Android). PWA nasłuchuje `devicemotion` tylko, gdy przeglądarka nie wymaga `DeviceMotionEvent.requestPermission` (Android Chrome); na iOS Safari i desktopie nic się nie dzieje i nie pojawia się żadne pytanie o zgodę. Powód: dodatkowy monit o zgodę psułby spokojne uruchamianie PWA, a komputer nie ma czujnika. Skutek: na iPhonie funkcja działa tylko w apce. Wykrywanie (`shake.ts`) jest wspólne, z fixture `shared/parity/shake.json`. Apka dodaje natywny moduł `expo-sensors` (wymaga nowego buildu deweloperskiego).

## Dostępność (#175)

**D-36 (2026-12-10) Esc i zarządzanie fokusem tylko w PWA.** Esc zamykający okna, przeniesienie fokusu do okna i powrót na wyzwalacz dotyczą klawiatury i przeglądarki; w apce odpowiednikiem jest przycisk „wstecz”/gest systemu i czytnik ekranu (`accessibilityViewIsModal` zostaje). Wspólne są: ukrycie zamkniętej szuflady przed technologią asystującą i poprawione kolory `textMuted` (≥ 4,5:1).

## Przybliżanie (#199)

**D-37 (2026-12-11) Odblokowanie przybliżania tylko w PWA.** PWA traci blokadę `maximum-scale=1.0, user-scalable=no` (WCAG 1.4.4) i w zamian ma pola o rozmiarze czcionki co najmniej 16 px na telefonie (`index.css`), żeby iOS nie przybliżał ekranu przy fokusie pola. Apka nie ma takiej blokady: używa systemowego powiększenia i skalowania czcionki, więc nie wymaga zmiany.


## Klucz UI po podmianie tymczasowego id (#223)

**D-38 (2026-12-12) Poprawka tylko w PWA.** W PWA rozwinięte ćwiczenie w treningu zwijało się, a otwarty edytor serii zamykał, gdy synchronizacja podmieniała tymczasowe `temp_item_*` / `temp_set_*` na id z serwera. PWA używa teraz `clientKey(row) = clientId ?? id`. Apka nie ma tego błędu: tworzy UUID po stronie klienta, które się nie zmieniają, więc nie wymaga zmiany. Lekcja: `docs/lessons/2026-12-12-pwa-ui-state-keyed-by-temp-id.md`.

## Znacznik stanu synchronizacji (#211)

**D-39 (2026-12-11) Co liczy znacznik.** Liczba „czeka” to wszystkie niewysłane zmiany: w apce wpisy outboxu w stanie `pending`, w PWA wszystkie operacje w kolejce IndexedDB, także te, które wyczerpały próby (pokazuje je też baner błędów). Aplikacje nie mają wspólnego nagłówka, więc znacznik stoi we wspólnym pasku nad ekranami (PWA `topBanner`, apka `StatusFrame`), nie w nagłówku każdego ekranu. PWA odświeża liczbę po dodaniu i usunięciu operacji oraz po każdym przebiegu synchronizacji, więc w trakcie długiego przebiegu może być chwilowo zawyżona.

## Eksport treningów do CSV (#210)

**D-40 (2026-12-12) Apka udostępnia CSV jako tekst.** Oba klienty budują ten sam plik (`workoutsCsv`, fixture `shared/parity/workoutsCsv.json`): zakończone treningi od najstarszego, jeden wiersz na serię, średnik i przecinek dziesiętny, notatki ćwiczenia i treningu. PWA pobiera plik `gymgate-treningi-RRRR-MM-DD.csv` (z BOM, żeby Excel czytał polskie litery). Apka nie ma `expo-sharing` ani `expo-file-system` jako zależności, więc oddaje CSV jako tekst przez systemowe „Udostępnij” (`Share.share`, tytuł = nazwa pliku); udostępnienie pliku `.csv` wymaga dodania tych modułów i nowej wersji natywnej.

## Siłownie (#249)

**D-41 (2026-12-13) Siłownia domyślna: apka offline, PWA tylko z siecią.** Wybór, wyszukiwanie i dodawanie siłowni działają offline w obu klientach. Siłownię domyślną apka zapisuje przez outbox (`profile`), a PWA przez `PATCH /api/auth/me`, jak resztę danych konta, więc wymaga tam sieci. Migracja lokalna apki czyści kursor synchronizacji raz, bo wcześniejsze wersje pominęły wiersze `gyms`.

## Dolny pasek „liquid glass” (#155)

**D-50 (2026-12-13) Szkło systemowe tylko w apce na iOS 26+.** Dolny pasek używa `expo-glass-effect` (`UIGlassEffect`). Na starszym iOS i na Androidzie zostaje rozmycie `expo-blur`. PWA się nie zmienia: przeglądarka nie udostępnia tego efektu, a pasek ma tam już rozmycie tła. Na szkle nieaktywne zakładki mają pełny kolor tekstu, bo szkło jest jaśniejsze niż tło motywu. Pasek trwającego treningu („Dodaj ćwiczenie” / „Zakończ trening”) zostaje bez zmian.

## Sylwetka partii mięśni (#147)

**D-51 (2026-12-13) PWA rysuje sylwetkę sama, z rysunku biblioteki apki.** Apka używa `react-native-body-highlighter` (MIT). PWA nie dodaje `@mjcdev/react-body-highlighter`: to wersja 0.0.4, ciągnie `ramda` i ma ten sam rysunek, więc ścieżki z biblioteki apki są skopiowane do `frontend/src/components/muscles/bodyPaths.ts` z licencją (decyzja właściciela dopuszczała własne SVG). Biodra (zginacze) nie mają części na rysunku i są tylko na liście. Kolor części: odcień akcentu, mocniejszy przy 3 i 6 seriach.

**D-52 (2026-12-13) Płeć sylwetki to ustawienie urządzenia, nie pole profilu.** Konto nie ma płci, a dodanie jej oznacza migrację wspólnej bazy, synchronizację i formularz profilu w obu klientach. „Sylwetka” w Ustawieniach → Trening zostaje na urządzeniu, jak krok ciężaru i cel tygodniowy; domyślnie mężczyzna. Mapa otwiera się małym przyciskiem „Partie mięśni” (prośba właściciela), w treningu i w podsumowaniu.

## Klawiatura cyfr przy serii (#262)

**D-53 (2026-12-13) Własna klawiatura cyfr jest tylko w PWA.** Apka ma przy tych polach systemową klawiaturę z samymi cyframi (`decimal-pad`, `number-pad`), a przeglądarka na iPhonie pokazuje pełną i przesuwa stronę. PWA ukrywa ją przez `inputMode="none"` i rysuje własne cyfry na dole; z myszą i zwykłą klawiaturą nic się nie zmienia.

**D-54 (2026-12-13) Ta sama klawiatura cyfr w apce (zastępuje D-53).** Właściciel chce identycznego wyglądu w obu klientach. Pola serii w apce mają `showSoftInputOnFocus={false}`, a `NumPad` rysuje cyfry nad całą aplikacją (`NumPadProvider` w `app/(app)/_layout.tsx`), żeby dolny pasek ich nie zasłaniał. Reguła klawiszy jest wspólna: `pressPadKey`, fixture `setStep.json`.

## Sylwetka w statystykach (#239)

**D-55 (2026-12-13) Okresy to ostatnie 7 i 30 dni, a nie tydzień i miesiąc z kalendarza.** W poniedziałek mapa z kalendarza byłaby pusta. Pełny kolor oznacza około 10 serii na partię w tygodniu (10 w 7 dniach, 40 w 30 dniach); w jednym treningu zostaje 6.

**D-56 (2026-12-13) Sylwetka w kreatorze planu liczy ćwiczenia, a nie serie (#151).** Plan nie zapisuje liczby serii, więc ćwiczenie to 1 dla partii wiodącej i pół dla pobocznej. Pełny kolor jest od 2 ćwiczeń, dzięki czemu partia poboczna, jedno ćwiczenie i dwa ćwiczenia mają trzy różne odcienie.

**D-57 (2026-12-13) Sylwetka jest wszędzie ukryta za przyciskiem „Partie mięśni”.** Decyzja właściciela: trening, podsumowanie, statystyki i kreator planu pokazują ją dopiero po dotknięciu.

**D-58 (2026-12-13) Trwający trening nie pokazuje sylwetki.** Decyzja właściciela: przycisk „Partie mięśni” jest w zakończonym treningu, w podsumowaniu, w statystykach i w kreatorze planu, ale nie w trakcie treningu. Zmienia D-57 tylko dla trwającego treningu.

**D-59 (2026-12-13) Siedem motywów i czystszy wygląd w obu klientach.** Decyzja właściciela: zostają cztery ciemne (Szmaragd, Kobalt, Żar, Malina) i trzy jasne (Mięta, Błękit, Róż), męskie, kobiece i neutralne; usunięty motyw na urządzeniu przechodzi na najbliższy. Apka generuje motywy wprost z `frontend/src/index.css`, więc kolory nie mogą się rozjechać.

## Zdjęcie ćwiczenia w karcie (#297)

**D-61 (2026-12-15) Miniatura zdjęcia zamiast przycisku „Pokaż zdjęcie”.** Właściciel uznał duży napis w karcie trwającego treningu za nietrafiony. W obu klientach karta ćwiczenia i szczegóły ćwiczenia w Statystykach pokazują małą (40 px) miniaturę pierwszego zdjęcia obok przycisków w nagłówku; dotknięcie otwiera podgląd jak wcześniej. Lista ćwiczeń zostaje przy ikonie.

## Niezapisane zmiany przy zamykaniu (#291)

**D-60 (2026-12-15) Pytanie tylko przy tapnięciu poza oknem.** Okno z wpisanymi danymi (notatki, szczegóły treningu, nowy trening, ustawienia sugestii, zgłoszenie, formularze konta) po tapnięciu w tło, Esc albo „wstecz” na Androidzie pyta „Wyjść bez zapisywania?”. Przycisk ✕ i przyciski samego okna zamykają bez pytania, bo to świadomy wybór. Zgłoszenie uwagi w PWA nie pyta, bo zachowuje szkic po zamknięciu; apka go nie zachowuje, więc pyta. Apka używa systemowego okna (`confirmDiscard`), PWA okna w stylu aplikacji.

## Alternatywy w planie (#295)

**D-62 (2026-12-15) Do dwóch alternatyw na ćwiczenie planu, „Zamień” na karcie.** Decyzja właściciela. Plan zapisuje alternatywy w `workout_plan_items.alternativeExerciseIds` (addytywnie; `PUT` bez `alternatives` zostawia je ćwiczeniom, które zostają, więc starsze wersje apki ich nie kasują). W trwającym treningu z planu karta ćwiczenia bez serii ma „Zamień”: pozycja jest usuwana, a wybrane ćwiczenie dodawane na koniec treningu (zwykłe `item.delete` + `item.add`, bez nowego endpointu), bez „Cofnij”. Alternatywa w treningu zalicza ćwiczenie planu w „Kolejne z planu” (`isPlanItemAdded`, fixture `planNext.json`). Apka przy migracji 0006 czyści kursor synchronizacji raz, żeby pobrać alternatywy planów pobranych wcześniej. PWA nie pokazuje w „Zamień” ćwiczeń, które już są w treningu; apka je pokazuje — drobna różnica do wyrównania, jeśli przeszkadza.

## Błędy bez blokujących okienek, „Ponów” (#208)

**D-85 (2026-12-16) Okienko zostaje tylko przy pytaniu, na które trzeba odpowiedzieć.** Błąd bez decyzji to toast; toast akcji tylko online (PWA: usuwanie, duplikowanie i ulubione planów, cel i siłownia domyślna na koncie, odświeżenie danych; apka: eksport CSV, odświeżenie danych, wylogowanie) ma przycisk „Ponów” i stoi 8 s zamiast 4 s. Zapisy idące przez kolejkę offline (PWA) albo outbox (apka) nie mają „Ponów”, bo ponawiają się same. „Usunięte na innym urządzeniu” też jest już toastem w obu klientach (dotąd okienko), więc ścieżka treningu nie ma żadnego blokującego okienka. Okienkami zostają: wylogowanie z niewysłanymi zmianami, usunięcie konta, odświeżenie danych lokalnych, porzucenie wpisanych danych, przełączenie konta przy logowaniu i usunięcie treningu; PWA pokazuje je w `ConfirmModal` zamiast `window.confirm`, apka w systemowym `Alert`. Błąd zapisu nowej siłowni stoi pod polem nazwy w obu klientach (WCAG 3.3.1).

## Crazy themes: wygląd całych ekranów (ADR 032)

**D-86 (2026-12-16) Wygląd całych ekranów crazy motywów jest na razie tylko w PWA.** W obu klientach crazy motywy mają kolory, kroje, kształty, kafelki, zestawy ikon, przyciski, dolny pasek i zakładki. W PWA każdy motyw dodatkowo przestylizowuje całe ekrany, okna i menu (`frontend/src/styles/skins/`). Właściciel zatrzymał dalsze prace („to, co jest, już nie rób więcej”); rozpoczęte przeniesienie do aplikacji leży na gałęzi `wip/app-skins`. Dokończenie w aplikacji to osobne zadanie.

## Synchronizacja i aktualizacje (16 grudnia)

**D-87 (2026-12-16) „Sprawdź aktualizację” tylko w PWA.** Właściciel nie dostał paska „Dostępna nowa wersja aplikacji” po wdrożeniu: przeglądarka sprawdza nowego service workera tylko przy pełnym wczytaniu strony, a PWA wznowiona z tła (iOS) się nie przeładowuje. PWA sprawdza więc sama po powrocie z tła i co 30 min, a w Ustawieniach ma sekcję „Synchronizacja” z „Sprawdź aktualizację” (wersja z numerem commita i datą budowania; nowa wersja włącza się dopiero po dotknięciu, nigdy w trakcie treningu) i „Odśwież dane lokalne”. Aplikacja nie ma `expo-updates`: nową wersję daje tylko nowe wydanie ze sklepu, więc jej sekcja „Synchronizacja” ma wersję z numerem buildu i „Odśwież dane lokalne”, bez sprawdzania aktualizacji.

## Maszyny na siłowni (16 grudnia)

**D-88 (2026-12-16) Live Activity w apce używa tej samej maszyny co ćwiczenie.** Maszyny i przełożenie (ADR 035) działają tak samo w obu klientach; jedyna różnica to Live Activity na iOS, której nie ma w PWA: podpowiada następne ćwiczenie (ciężar i powtórzenia) z sesji na tym samym ustawieniu (siłownia + maszyna), bez wracania do statystyk wszystkich maszyn.

## Timer przerwy (#339)

- Ustawienia („Timer przerwy” wł./wył., domyślnie wyłączony; czas 60/90/120/180 s, domyślnie 90) są na urządzeniu, jak krok ciężaru i sugestie progresu, w obu klientach. Bez zmian w backendzie i bez migracji.
- Na końcu przerwy wibracja (PWA `navigator.vibrate`, gdzie przeglądarka pozwala, np. nie iOS Safari; aplikacja `Vibration` i haptyk `expo-haptics`) i napis „Koniec przerwy”. Dźwięk (follow-up #339): w PWA krótki sygnał z dwóch tonów generowany przez Web Audio (bez pliku i zależności), z ustawieniem „Dźwięk na koniec przerwy” (domyślnie włączony, działa tylko przy włączonym timerze; kontekst audio budzony przy zapisie serii, żeby iOS Safari pozwolił zagrać). W apce dźwięku nie ma: w `mobile/package.json` nie ma modułu audio (`expo-audio` ani `expo-av`), a właściciel nie chce nowej zależności; zostają wibracja i haptyk, więc w apce nie ma też przełącznika dźwięku. Gdy moduł audio trafi do apki (np. z innego powodu), dodać sygnał i przełącznik.
- Odliczanie trzyma czas końca, nie liczbę tyknięć; po powrocie z tła dłużej niż 10 s po końcu pasek znika bez wibracji.
- Seria dodana przyciskiem Live Activity (`runActivityButton` w `useLiveActivity`) uruchamia timer tak samo jak dotknięcie w apce, z poszanowaniem ustawienia „Timer przerwy”. Odliczania w samej Live Activity nie ma: jej stan (`ActivityProps`) ma tylko czas startu treningu i ostatniej aktywności, bez pola z czasem końca przerwy, a dodanie go wymaga zmiany widgetu (rozszerzenie natywne), więc pominięte.

## Brak tonażu (kg podniesionych)

**D-89 (2026-12-18) Żaden klient nie pokazuje „ile kg podniosłem”.** Właściciel uznał sumę ciężar × powtórzenia za bezsensowną (np. podciąganie bez obciążenia daje 0 kg). Usunięte w PWA i aplikacji: wykres „Objętość tygodniowa”, kafelek „Objętość” podsumowania, kg przy ćwiczeniu w oknie „Trening zakończony”. Backend bez zmian (pola `totalVolume`, `volume` w odpowiedziach zostają dla zainstalowanych buildów), eksport CSV też. Usunięte też „+N% objętości vs ostatnio” przy ćwiczeniu w podsumowaniu (liczone z tej samej sumy, 2026-12-18); znaczek „Rekord” (najcięższa seria, potem powtórzenia) zostaje. Zostają „Partie w tygodniu” (serie, 4 tygodnie).


## Superserie (#341, ADR 043)

**D-90 (2026-12-19) Superseria to oznaczenie pary ćwiczeń, definiowane w planie.** Decyzja właściciela („tylko oznaczenie”, projekt zaakceptowany 19.12). Oba klienty: w edytorze planu „⇄ Połącz w superserię z następnym” między sąsiadami, para w ramce z pigułkami „⇄ SUPERSERIA” i „Rozłącz”. Dodanie do treningu ćwiczenia z pary planu dodaje od razu oba, w ramce „⇄ ZALECANA SUPERSERIA”, ze znacznikami A1/A2 zamiast numerów. W treningu „⇄ Połącz w superserię” w menu „⋯” (okno „Superseria”: ćwiczenie z treningu, z planu albo „+ Dodaj nowe ćwiczenie”) i „Rozłącz superserię”; taka para jest tylko w tym treningu, nigdy w planie. Timer przerwy (gdy włączony) nie startuje po serii pierwszego ćwiczenia pary, także po serii z Live Activity. Zapis serii bez zmian, bez przewijania. Pole `supersetGroup` na pozycji planu i treningu (addytywnie); logika `superset.ts`, fixture `superset.json`. ADR 043.

## Filtr siłowni jako lista rozwijana (ADR 044)

**D-91 (2026-12-19) Filtr siłowni na ekranie ćwiczenia to przycisk z listą pod spodem.** Prośba właściciela. Oba klienty: przycisk z bieżącym wyborem i strzałką, lista „Wszystkie siłownie” + siłownie, wybór zamyka listę. W PWA lista zamyka się też Escape i dotknięciem poza nią; w apce lista jest w układzie pod przyciskiem (przesuwa treść w dół, bez nakładki). Etykieta „Wszystkie” z chipów przeszła na „Wszystkie siłownie”. „Ciężary na siłowniach” zostają przy chipach. ADR 044.

## Waga jako kafelek (ADR 045)

**D-92 (2026-12-19) Waga ciała to kafelek karty podsumowania, nie osobny przycisk.** Prośba właściciela: jeden z trzech kafelków ma być „Dodaj dzisiejszą wagę” z ostatnio wpisaną wagą; zastępuje domyślny „Ten rok”. Obie platformy tak samo. Decyzje własne: (1) „Waga” to nowa statystyka w wyborze („Waga ciała”); zapisany wybór ze statystyką „Ten rok” jest raz (znacznik na urządzeniu) podmieniany: „Ten rok” → „Waga” na tym samym miejscu, a „Ten rok” nadal można wybrać; (2) tekst kafelka z funkcji `weightTile` w obu klientach, fixture `bodyWeight.json`; (3) dotknięcie kafelka wagi otwiera wpis, innych kafelków wybór statystyk; (4) przełącznik „Przycisk wagi na ekranie Treningi” zostaje: wyłączony, dotknięcie kafelka otwiera wybór statystyk; (5) link „Historia” z dawnej karty usunięty, historia jest w Ustawienia → Waga. ADR 045 zastępuje tylko przycisk z ADR 038.

## Wersje planu (ADR 046)

**D-93 (2026-12-19) Wersję planu zakłada się ręcznie, każda ma własną historię treningów.** Decyzja właściciela: „Utwórz nową wersję” zaczyna wersję N+1 bez treningów, zwykła edycja poprawia bieżącą, starsze wersje można przeglądać w „Historii”. Backend: `workout_plans.currentVersion`, `workouts.workoutPlanVersion` (obie addytywnie), `POST /api/plans/:id/versions` i operacja `plan.newVersion`; migracja apki 0011. Od siebie: (1) dotychczasowe automatyczne wersje stają się prawdziwymi wersjami (`currentVersion` = najnowszy wiersz), (2) treningów sprzed zmiany nie uzupełniamy, wersję daje `workoutPlanVersionOf` z dat wersji (PWA liczy ją na serwerze, apka z własnej bazy), (3) „Utwórz nową wersję” czeka na zapisanie zmian formularza, bo nowa wersja kopiuje zapisany plan, (4) w „Historii” są zakończone treningi tylko zalogowanego użytkownika. Zob. ADR 046.

## Trzy wybory przed serią (ADR 047)

**D-94 (2026-12-19) „Wpisz sam” otwiera edytor z pustym ciężarem.** Właściciel: nic nie jest podsuwane domyślnie, użytkownik wybiera „Jak ostatnio”, „Sugerowane” albo wpisuje sam. Dlatego edytor po „Wpisz sam” ma pusty ciężar i powtórzenia z ostatniego razu (0 × 1, gdy nic nie wiadomo). „Sugerowane” znika, gdy jest równe „Jak ostatnio”; porada „dodatkowa seria” nie ma już własnego tekstu (dodatkowa seria to kolejny wiersz wyboru z „Jak ostatnio”). Linia „dlaczego” usunięta w obu klientach. Przycisk „Wpisz sam” w apce zachowuje id `add-set-<n>` dla przepływów Maestro; „Jak ostatnio” ma id `set-choice-last` (dawne `ready-set-save`). ADR 047.

## „Dodaj wszystkie” tylko raz (#383, #384)

**D-97 (2026-12-19) „Dodaj wszystkie” zostaje tylko na pustym treningu.** Właściciel zgłosił, że akcja „cały plan” jest dwa razy i że „Dodaj wszystkie” wisi ciągle. Przyczyna: pusty trening pokazywał baner „Kolejne z planu” z „Dodaj wszystkie (N)” oraz pod nim pusty stan z „Dodaj cały plan (N)”, a lista planu miała jeszcze „Dodaj pozostałe (N)”. Od siebie: (1) zostaje przycisk pustego stanu, nazwany „Dodaj wszystkie (N)”, (2) znika z banera i z listy planu, (3) nie ma go też, gdy do dodania zostało jedno ćwiczenie (jak dotąd), (4) w obu klientach tak samo (`canAddAllFromPlan`).

## Dopracowanie po uwagach właściciela (#380, #381, #385, #386)

**D-95 (2026-12-19) Wybór siłowni w rzędzie zakładek jest zwarty, lista pod całym rzędem.** Cztery zakładki plus przycisk nie mieszczą się na 375 px z pełną nazwą, więc przycisk pokazuje „Wszystkie” albo nazwę siłowni przyciętą do ok. 112 px, ze strzałką w dół; pełne nazwy są na liście. W PWA lista jest pozycjonowana pod przyciskiem (wyrównana do prawej), w apce otwiera się w normalnym przepływie pod rzędem, bo absolutne pozycjonowanie poza rodzicem nie przyjmuje dotyku na Androidzie. Zakładki mogą się lekko zwęzić (etykiety przycinane).

**D-96 (2026-12-19) „Wpisz sam” dostaje drugą linię „kg × powt.”.** Zamiast ikony albo słowa „własne”: ten sam wyciszony styl co wartości pod „Jak ostatnio” i „Sugerowane”, i podpowiada, co się wpisuje.

**D-98 (2026-12-19) Zmiana tekstów przełożenia bez ADR.** Etykieta „Te same ciężary co na zwykłej maszynie” i zdanie pod nią to doprecyzowanie ADR 035, dane i zachowanie bez zmian, więc ADR 048 nie powstaje. Okno „Inna maszyna niż ostatnio” zostaje z własnymi tekstami.

**D-99 (2026-12-19) Superserię w planie robi się z menu „⋯” ćwiczenia, para przesuwa się jako blok.** Prośba właściciela (#374) w obu klientach. Decyzje własne: (1) menu „⋯” ma tylko „Połącz w superserię” / „Rozłącz superserię”, bo alternatywy i „Usuń” zostają na wierszu (nic nie usuwamy); gdy nie ma drugiego ćwiczenia bez pary, menu mówi, żeby dodać drugie; (2) okno wyboru wymienia wszystkie pozostałe ćwiczenia bez pary w kolejności planu, wybrane trafia tuż pod pierwsze (`linkWithPartner`); (3) w przeciąganiu blok o rozmiarze dwa przesuwa się jak pojedynczy wiersz między blokami, a pojedynczy wiersz przeskakuje całą parę, więc para nigdy się nie rozdziela (`moveSupersetBlock`); (4) w apce wysokość slotu listy spadła ze 128 do 104, bo zniknęła linia przycisku łączenia; (5) istniejąca pigułka „Rozłącz” na ramce zostaje obok opcji w menu. ADR 051.

## Przeglądarka wersji planu (ADR 052)

**D-100 (2026-12-19) „Wersje” i „Historia zmian” to osobne widoki, wersja ma szczegóły.** Właściciel (#382, #375): rozdzielić wersje planu od historii zmian i dać się przeglądać każdej wersji. Od siebie: (1) jedno okno z trzema widokami (lista, szczegóły wersji, historia zmian) zamiast nowych tras, przycisk „Wersje” w edytorze w miejscu dawnej „Historii”, „Utwórz nową wersję” bez zmian; (2) ćwiczenia wersji bez serii i powtórzeń, bo migawka ich nie przechowuje, bez nowego pola w backendzie; (3) wyniki wersji to liczba treningów, suma serii i data ostatniego treningu z istniejącej odpowiedzi historii; (4) zakres dat wersji kończy się datą założenia następnej, bez długich myślników („od 10 sty”, „10 sty do 1 lut”); (5) w apce id przycisku to `plan-versions-open` (dawne `plan-history-open`), Maestro zaktualizowane. ADR 052 zastępuje punkt 6 ADR 046.

## Pytanie „Niezapisane zmiany”

**D-101 (2026-12-22) „Zostań” znika tylko w PWA.** Właściciel poprosił o usunięcie przycisku. W PWA zostaje się na formularzu przez X albo dotknięcie obok okna. Apka używa systemowego `Alert`, który na iOS nie ma X i nie zamyka się dotknięciem obok, więc bez „Zostań” nie dałoby się wrócić do formularza.

## Trener i podopieczny (ADR 074)

**D-102 (2026-12-22) Panel trenera jest tylko w PWA, apka ma stronę podopiecznego.** Właściciel zatwierdził etap 1 z panelem trenera w PWA. W apce: Ustawienia → „Trener” (kod, zgoda, koniec współpracy) i okno „Trener zmienił Twój plan”. Od siebie: (1) apka nie otwiera linku z zaproszeniem, kod wpisuje się ręcznie; (2) o wiadomości apka pyta po udanej synchronizacji, a nie przy każdym powrocie na wierzch, bo wtedy ma już nowy plan; (3) dzień planu trwającego treningu leży w kolumnie `workouts.start_plan` (tylko lokalnie), w PWA w localStorage; (4) własna edycja planu w trakcie treningu działa od razu jak dotąd, zamrożone są tylko zmiany trenera.

**D-103 (2026-12-22) Panel trenera jest też w apce (zastępuje pierwszą część D-102).** Właściciel poprosił o etap 3. Te same ekrany, teksty i zasady co w PWA, tylko z siecią. Różnice, od siebie: (1) „Usuń plan” jest przyciskiem na karcie, nie w menu „⋯”; (2) przy wyjściu z niewysłanymi zmianami pyta systemowy `Alert` z „Zostań” (jak D-101); (3) „Wstecz” cofa o jeden widok (wybór ćwiczenia, dzień, plan), a dotknięcie zakładki wychodzi z całego panelu po tym samym pytaniu; w tym celu pasek w całej apce zamyka ekrany leżące nad zakładkami (`useGoToTab`), zamiast układać na nich drugi zestaw zakładek, więc każdy formularz z niezapisanymi zmianami pyta także przy dotknięciu zakładki; (4) szkic leży na telefonie (`expo-sqlite/kv-store`) i nie przechodzi między telefonem a przeglądarką; (5) link z zaproszeniem idzie przez systemowe udostępnianie i otwiera PWA.

**D-104 (2026-12-22) Powiadomienia na telefon o zmianie trenera są tylko w PWA (ADR 075).** Właściciel poprosił o powiadomienia (etap 3). Apka na iOS potrzebuje do nich uprawnienia, które podpisuje tylko płatne konto Apple Developer, a apka jest dziś podpisywana darmowym Apple ID. Do tego czasu apka pokazuje „Trener zmienił Twój plan” po otwarciu i synchronizacji, a kto chce sygnału na telefon, włącza go w PWA dodanej do ekranu początkowego.

**D-105 (2026-12-22) Plan prowadzi do treningu, mniej stuknięć (ADR 076).** Właściciel zatwierdził makiety etapu 1 i 2 oraz propozycję timera przerwy „ale by nie pojawiało się zawsze”; wybór kilku ćwiczeń naraz odrzucił. Oba klienty działają tak samo. Od siebie: (1) propozycja timera pokazuje się raz na urządzenie, samo pokazanie ją zużywa, a następna seria ją chowa; (2) w edytorze serii zostaje „Anuluj”; (3) w apce dodatkowo ekran przewija się do ćwiczenia, które otworzyło się samo; (4) notatka z poprzedniego razu wraca do puli, gdy ćwiczenie albo cały trwający trening zostaje usunięty.

**D-106 (2026-12-22) Poprawki po audycie: co jest wspólne, a co tylko w PWA (ADR 077).** W obu klientach: menu „⋯” i zdjęcie leżą obok przycisku rozwijania ćwiczenia, a nie w nim (VoiceOver i TalkBack nie sięgają do przycisku w przycisku), nagłówek mówi, czy jest rozwinięty, kafelki na Starcie czytają swoje wartości, a kolor „dodane” i tekst na `activeBorder` mają kontrast co najmniej 4,5:1 w każdym motywie. Tylko w PWA: „wstecz” przeglądarki, pozycja przewinięcia, fokus w oknach i w polach oraz rozmiar zegara w motywach „crazy”; w apce robi to stos nawigacji i systemowe okna, a zegar ma jeden rozmiar. Od siebie: dotknięcie notatki z poprzedniego razu w apce nie zwija już ćwiczenia.

**D-107 (2026-12-22) Zwarte Ćwiczenia i Historia, filtry w jednym oknie (ADR 078).** Właściciel zatwierdził makiety i poprosił o dopracowanie filtrów. Oba klienty działają tak samo. Od siebie: (1) lista ćwiczenia, planu i siłowni jest drugim krokiem w tym samym oknie, nie drugim oknem na wierzchu; (2) wybór działa od razu, bez „Zastosuj”; (3) na telefonie węższym niż 390 trening w toku pokazuje samo „w toku”, żeby zmieściła się nazwa; (4) okno „Wybierz ćwiczenie” zostaje przy kartach. Błąd zegara w dolnym pasku (liczył dalej po 2 godzinach bez aktywności) był tylko w PWA; apka już używała `computeWorkoutElapsed`.

**D-108 (2026-12-22) Zmiana trenera to karta na Starcie, bez okna i bez powiadomień (ADR 079, zastępuje D-104).** Właściciel uznał, że wystarczy znak na ekranie startu z akceptacją. Oba klienty działają tak samo. Od siebie: „Akceptuj” znaczy „widziałem”, bo plan zmienia się od razu.

**D-109 (2026-12-22) Ekran treningu: bieżące ćwiczenie i wiersze (ADR 080).** Właściciel zatwierdził makiety. Oba klienty działają tak samo. Od siebie: (1) chip maszyny i „Uwaga:” z poprzedniego razu są tylko przy otwartym ćwiczeniu; (2) w superserii A1/A2 zostaje w kółku, a „✓” stoi przed linią pod nazwą; (3) na wąskim telefonie pola ciężaru i powtórzeń są jedno pod drugim, a w PWA poniżej 380 px przyciski na dole nie mają ikon, żeby tekst mieścił się w jednej linii.

**D-110 (2026-12-22) Plany: aktywny plan otwarty, pozostałe jako wiersze (ADR 081).** Właściciel zatwierdził makiety. Oba klienty działają tak samo. Od siebie: (1) plan jednodniowy ma ten sam układ, a jego jedyny wiersz nazywa się „Ćwiczenia”; (2) administrator zachowuje „⋯” przy każdym dniu planu wbudowanego; (3) gwiazdka znika z „Gotowych”, bo zmieniała tam tylko kolejność; (4) nowa kopia gotowego planu ląduje w „Moje” otwarta; (5) szukanie znajduje cały plan, gdy pasuje choć jeden jego dzień.

## Gest od lewej krawędzi (#459)

**D-111 (2026-12-22) W PWA menu otwiera tylko przycisk ☰, lewa krawędź należy do cofania.** Właściciel nie chce, żeby cofanie palcem otwierało menu z „Wyloguj się”. Telefon daje zainstalowanej PWA własny gest cofania od tej samej krawędzi, więc oba ruszały naraz, a przerwany gest zostawiał menu w połowie ekranu. Zamykanie przeciągnięciem w lewo zostaje. Od siebie: w apce nic się nie zmienia (D-08), bo gest menu działa tam tylko na zakładkach, gdzie iOS nie ma cofania, a przerwany gest zawsze kończy się menu otwartym albo zamkniętym.

## Błędy z przeklikania całej aplikacji (2026-12-22)

**D-112 (2026-12-22) Poprawki po przejściu całej aplikacji.** Zlecenie właściciela: znaleźć i usunąć błędy. Oba klienty działają tak samo: (1) dwa szybkie dotknięcia „Rozpocznij” dają jeden trening (w PWA dublowały ćwiczenia, w apce tworzyły drugi trening); w apce start z planu jednym dotknięciem otwiera trwający trening, a okno „Nowy trening” dalej zawsze zaczyna nowy; (2) serie mają numery według miejsca, także w CSV i na ekranie blokady, bo zapisany numer po usunięciu środkowej serii ma lukę; (3) szukanie stawia nazwy z wpisanym słowem przed nazwami tylko podobnymi; (4) karta startowa bez gotowych planów na urządzeniu nie każe wybierać wersji; (5) komunikat o złej serii podaje zakres. Tylko w PWA: podsumowanie po „Usuń puste i zakończ” pokazywało usunięte ćwiczenia, gdy w tym czasie wróciła sieć i zmieniły się tymczasowe id; apka ma stałe id.

**D-113 (2026-12-22) Cztery spokojne motywy.** Właściciel poprosił o około cztery nowe motywy i zostawił wybór. Kreda, Las, Piernik i Fiord, każdy ciemny i jasny, w sekcji „Spokojne” zaraz pod „Własnym”, w obu klientach tak samo (ADR 082).

**D-114 (2026-12-22) Wybór przy pustym treningu i siłownia w historii.** Prośby właściciela (#457, #458), oba klienty tak samo: trening z planu zaczyna się pusty z przyciskami „Dodaj wszystkie” i „Po kolei” (ADR 083), a siłownia ma w historii osobną linię i jest przy każdej sesji ćwiczenia (ADR 084). Od siebie: wyboru nie zapamiętujemy, a pasek postępu liczy także ćwiczenia z planu jeszcze niedodane.

**D-115 (2026-12-22) Funty na wybranej maszynie.** Prośba właściciela, oba klienty tak samo (ADR 085). Od siebie: baza zostaje w kg, jednostkę pamięta urządzenie (osobno telefon i przeglądarka), ukończony trening i statystyki są w kg, a proponowany ciężar jest zaokrąglany do skoku, który da się ustawić. Reguła 0,5 kg w apce zniknęła, bo 135 lb to 61,23 kg (OQ-4).

**D-116 (2026-12-22) Telefon w profilu musi wyglądać jak numer.** Oba klienty zapisywały dowolny tekst. Teraz pole przyjmuje 7–15 cyfr ze spacjami, myślnikami, nawiasami i „+” na początku (fixture `phone.json`) i dalej może zostać puste. Od siebie: serwer sprawdza tylko długość jak dotąd, bo starsze wersje apki mogą wysłać wcześniej zapisany tekst, a niezmieniony stary numer nie blokuje zapisu imienia.

**D-117 (2026-12-22) Pytanie o nową wersję planu czeka, aż zamknie się menu (tylko apka).** iOS nie pokazuje okna otwartego w trakcie znikania poprzedniego, więc „Utwórz nową wersję” z „⋯” na Planach mogło nic nie zrobić. Reguła jest teraz w jednym miejscu (`useOpenAfterClose`), wspólnym z menu treningu i ćwiczenia. PWA nie ma tego ograniczenia.

**D-118 (2026-12-22) Jednostki w ustawieniach, statystyki w kg albo lb.** Prośba właściciela, oba klienty tak samo (ADR 086). Od siebie: lista pokazuje tylko ćwiczenia, które gdzieś są w lb, za to ze wszystkimi ich siłowniami; jednostkę statystyk zmienia też przełącznik przy wykresie; historia treningów i waga ciała zostają w kg.

**D-119 (2026-12-22) „Wpisz sam” z wpisanym ostatnim ciężarem i „0 z 3 serii” na zwiniętym ćwiczeniu.** Prośby właściciela, oba klienty tak samo (ADR 087). Od siebie: po „Dobiorę sam” na innej maszynie pole ciężaru dalej jest puste.

**D-120 (2026-12-22) Krótkie opisy ustawień i okna, które się przewijają.** Prośby właściciela (#466, #467), oba klienty tak samo. Pod każdym ustawieniem jest jedna krótka linijka bez przykładów liczbowych (zmienia BR1), „Sugestie korzystają z wagi” to teraz „Licz moją wagę”. Okno wyższe niż ekran przewija się pod swoim tytułem; w PWA dotyczy to każdego okna, w apce formularzy, w których nie ma już własnej listy.

**D-121 (2026-12-22) W PWA przeciągnięcie od lewej krawędzi otwiera menu na każdym ekranie.** Prośba właściciela (#468), zastępuje D-111. Strona blokuje przy tej krawędzi cofanie iPhone'a, więc wraca się strzałką na ekranie. W apce bez zmian (D-08): na ekranach podrzędnych lewa krawędź to systemowe cofanie, którego użytkownicy apki się spodziewają.

**D-122 (2026-12-22) Ikona GymGate w PWA.** Prośba właściciela, tylko PWA: ten sam znak co ikona apki zamiast tymczasowych dwóch kół, także na ekranie początkowym iPhone'a.

**D-123 (2026-12-22) Znak GymGate zamiast pucharu na ekranach logowania.** Ciąg dalszy D-122, oba klienty: ten sam kształt co ikona apki, narysowany w kolorze motywu.

**D-124 (2026-12-23) PWA pamięta filtry po powrocie z ćwiczenia, treningu i planu.** Zgłoszenie właściciela. Ćwiczenia, Historia i Plany trzymają filtry, wyszukiwanie i kolejność do wylogowania albo przeładowania strony, jak apka, która nie zamyka zakładek. Wybór ćwiczenia do treningu lub planu zawsze zaczyna się bez filtrów. W PWA stuknięta zakładka ćwiczenia („Trend”, „Historia”…) nie miga już w drodze do swojej strony; w apce tego błędu nie było.

**D-125 (2026-12-23) Spokojna karta „Ostatnio słabiej” z ciężarem, do którego wrócić (#476).** Z przeglądu aplikacji, właściciel się zgodził; oba klienty tak samo (ADR 088). Karta nie jest już czerwona.

**D-126 (2026-12-23) PWA pobiera dane na starcie raz (#473).** Tylko PWA: najpierw wysyła kolejkę zmian, potem pobiera wszystko jeden raz zamiast trzech. Apka pobiera same zmiany od początku.

**D-127 (2026-12-23) „Zapisz serię” i komunikat o błędzie zawsze nad klawiaturą (#479).** Oba klienty: edytor przewija się ponownie, gdy urośnie o linijkę błędu. W PWA baner „Brak połączenia” nie pokazuje się w treningu, bo mówi to już etykieta w rogu; apka nie ma takiego banera.

**D-128 (2026-12-23) Pytanie przed zakończeniem i powrót do treningu (#472, ADR 089).** Oba klienty: trening z planu, w którym coś zostało, pyta przed zakończeniem, a podsumowanie ma „Wróć do treningu”. PWA wysyła `PATCH` ze `status: DRAFT`, apka operację `workout.reopen`, więc serwer trzeba wydać przed nową wersją apki.

**D-129 (2026-12-23) „Kolejne z planu” pod aktualnym ćwiczeniem (#474, ADR 090).** Właściciel wybrał z makiety; oba klienty tak samo. Baner stoi bez wyróżnienia pod ćwiczeniem, które się robi, a po ostatniej serii wraca na górę i ekran do niego przewija.

**D-130 (2026-12-23) Skopiowany gotowy plan od razu jest aktywny, gdy żadnego nie ma.** „Zacznij z tym planem” na Planach działa teraz jak „Zacznij z gotowego planu” na Starcie (ADR 076): pierwszy plan widać na Starcie bez dodatkowego kroku. Aktywny plan nigdy nie jest podmieniany. Oba klienty.

**D-131 (2026-12-23) Trening zaczęty offline w PWA zachowuje czas startu.** Tylko PWA i serwer (`startedAt` w `POST /api/workouts`): po synchronizacji licznik zaczynał od zera. Apka zawsze wysyłała czas startu w `workout.create`.

**D-132 (2026-12-23) Rekordy bez obciążenia w powtórzeniach, kafelki nazwane po tym, co liczą.** „0 kg” przy podciąganiu nic nie mówiło, więc „Rekordy” i „Aktualne” pokazują „11 powt.”. „Miesiąc” i „Ten rok” liczyły ostatnie 30 dni i 12 miesięcy, więc nazywają się „Ostatni miesiąc” i „Ostatni rok”. Oba klienty.

**D-133 (2026-12-23) Pusty ciężar trzeba wpisać (ADR 091).** Właściciel poprosił. W ćwiczeniu bez historii „Zapisz serię” nie zapisuje już 0 kg × 1, tylko prosi o ciężar; wpisane 0 przechodzi, a ćwiczenia z masą ciała zapisują się bez obciążenia. Oba klienty.

**D-134 (2026-12-23) Nowe kolory motywów i ich wybór, Historia tygodniami, serię wpisuje się w panelu na dole (ADR 092, 093, 094).** Właściciel zatwierdził makiety tych trzech rzeczy; układ ekranów Start i Trening zostaje. Oba klienty tak samo. Jedyna różnica: bez ekranu dotykowego PWA nie pokazuje w panelu cyfr.

**D-135 (2026-12-24) „+ Alternatywa” w planie jest mała i po prawej, nazwa ćwiczenia ma dwie linie.** Właściciel poprosił o cichszy przycisk. W PWA stoi w wierszu z partią mięśni, w apce w linii alternatyw pod wierszem. Przy okazji: „Edytuj plan” z „Wersje” nie ma „Anuluj” (nie mieściło się, robi to samo co strzałka). Oba klienty. Tylko PWA miała błąd okna „Wybierz ćwiczenie” (rosło razem z planem); apka otwiera je jako osobny ekran.

**D-136 (2026-12-24) Układ na komputer jest tylko w PWA (#482, ADR 095).** Właściciel wybrał z makiet: stałe menu, historia z treningiem obok i planer z biblioteką ćwiczeń, seriami na partię i czasem dnia. Od 1024 px szerokości; na telefonie PWA i apka bez zmian. Apka działa na telefonie, więc nie ma tu odpowiednika.

**D-137 (2026-12-24) Audyt całej aplikacji: co naprawiono i gdzie.** Tylko PWA: zapisana seria znikała i wracała (#507), po zalogowaniu przez chwilę było widać puste konto (#504), a po „Zamień na alternatywę” żadne ćwiczenie nie było otwarte; apka zapisuje serię i kolejkę razem, ma ekran pobierania i otwiera dodane ćwiczenie. Oba klienty: „Podopieczni” dochodzili do menu po odpowiedzi serwera i przesuwali je (#504), powtórzona nazwa dnia dawała „Masz już plan o tej nazwie”, a karta „Partie w tygodniu” sumowała 4 tygodnie, więc nazywa się „Partie z 4 tygodni”.

**D-138 (2026-12-24) Wygoda ze zgłoszeń właściciela (#496, #497, #499, #501, #503, #505, #511, ADR 096).** Oba klienty: „Zamień na alternatywę” zostawia ćwiczenie na jego miejscu (zmienia D-62, było na końcu); przełącznik działa po dotknięciu całego wiersza; „Data i siłownia” ma strzałkę; od drugiej serii jest „Poprzednia seria”; wyszukiwarka zna skróty i angielskie nazwy, a najczęściej robione ćwiczenia są wyżej; Historia mówi, w których ćwiczeniach padły rekordy, a ukończony trening podaje ich wyniki; „Ostatnio słabiej” jest wyraźniejsze. Tylko PWA: zaznaczony ciężar w kolorze motywu (#503), apka miała to wcześniej.

**D-139 (2026-12-24) Jeden zapis czasu i cztery drobne poprawki z przeglądu (#478, #480, #481, #483).** Oba klienty: czas ma wszędzie postać „1 h 15 min” (zastępuje D-25), a zegar treningu od godziny „1:14:23”; miesięczna suma od 10 godzin to pełne godziny, bo minuty nie mieszczą się w kafelku; „+ Nowe” to teraz „+ Nowe ćwiczenie” (na telefonach węższych niż 360 px zostaje krótkie); „Usuń trening” stoi osobno i w kolorze ostrzeżenia; nowe ćwiczenie pyta o nazwę, główne mięśnie i sprzęt, a reszta czeka pod „Więcej” (edycja pokazuje wszystko). Tylko PWA: filtry na liście ćwiczeń mają 44 px. Rysowania samych widocznych wierszy nie dodano: przy 300 ćwiczeniach i procesorze spowolnionym 4 razy przewijanie nie gubi klatek.

**D-140 (2026-12-24) Podsumowanie mówi, ile z planu zrobiono (#475).** Oba klienty: po treningu z planu „1 z 7 ćwiczeń z planu” (liczy się ćwiczenie z choć jedną serią albo jego alternatywa), a poniżej połowy planu zamiast „Świetna sesja!” jest „Krótszy trening też się liczy!”. Tylko w podsumowaniu, bo plan w historii mógł się od tamtej pory zmienić. Ukończony trening pokazuje datę raz, w nagłówku. Objętości i łącznej liczby serii ze zgłoszenia nie dodano: właściciel odrzucił je wcześniej (D-89, ADR 062).

**D-141 (2026-12-24) PWA ładuje ekrany osobno (#477), tylko PWA.** Logowanie pobiera 107 kB zamiast 308 kB, start zalogowanego 242 kB (po kompresji). Statystyki, plany, ustawienia, waga i panel trenera są w osobnych plikach; pobierają się same po 3 sekundach i są w pamięci service workera, więc działają offline. Apka ma cały kod w sobie, więc nie ma tu odpowiednika.

**D-142 (2026-12-24) PWA nie pobiera ponownie tego, co się nie zmieniło (#473), i wysyła nagłówki ochronne (#484).** Tylko PWA: serwer jest pytany za każdym razem, ale na „bez zmian” (304) nic nie jest ściągane; ponowny start to 1,5 KB zamiast 128 KB. Apka pobiera same zmiany przez `GET /api/sync/pull`, a nagłówki strony jej nie dotyczą. `Content-Security-Policy` na razie tylko zgłasza naruszenia w konsoli. Miejsce trzymania tokena czeka na decyzję właściciela.

**D-143 (2026-12-25) Zdjęcia ćwiczenia obok siebie na szerokim ekranie, tylko PWA.** Właściciel poprosił. Od 768 px szerokości okno jest szersze, a pozycja startowa i końcowa stoją obok siebie; na telefonie w obu klientach zostają jedna pod drugą. Przy okazji „Odśwież” przy nowej wersji PWA zawsze przeładowuje stronę; apka aktualizuje się przez sklep, więc nie ma tu odpowiednika.

**D-144 (2026-12-25) Po dzisiejszym treningu Start nie proponuje kolejnego (#526, ADR 098).** Oba klienty: „Trening zrobiony” i „Następnym razem: <dzień>” zamiast przycisku startu, także po treningu spoza planu. „Trenuj” dalej zaczyna nowy, a zalecany dzień nazywa się tam „Następny”.

**D-145 (2026-12-26) Ankieta dobiera plan, a przewodnik pokazuje nowej osobie przyciski (ADR 100).** Właściciel poprosił. Oba klienty działają tak samo. Od siebie: (1) o dni i priorytet pytamy każdego (na prośbę właściciela), a początkującym z 5–6 dniami proponujemy Góra/dół zamiast Push-pull-legs, bo 6 dni na start to za dużo; (2) wybór planu nie zaczyna treningu, żeby osoba mogła go najpierw obejrzeć. (3) „Dalej” otwiera zakładkę albo okno nowego treningu, ale niczego nie zapisuje, więc nie zacznie treningu przypadkiem. Tylko apka: przewodnik czeka na pierwszą synchronizację, żeby nie mignął na nowym telefonie komuś, kto ma już treningi, i nie przewija do przycisku poza ekranem, tylko wtedy nic nie pokazuje.

**D-146 (2026-12-26) Przed serią „Powtórz” albo „Spróbuj”, a wpisywanie niżej (ADR 101).** Właściciel wybrał wersję C z makiet i poprosił o prostsze podpisy i opisy. Oba klienty tak samo. Od siebie: (1) „Spróbuj” znika też wtedy, gdy ostatnia seria była cięższa niż propozycja; (2) gdy sugerowany ciężar okaże się za duży, w jego miejsce wchodzi „Lżej” z ciężarem z ostatniego treningu, zamiast zdania „Dziś ciężej? Zostań przy…”; (3) „Dotknij, żeby zapisać” jest tylko przy pierwszej serii ćwiczenia.

**D-147 (2026-12-26) Start porównuje wyniki tylko w obrębie jednej siłowni (#552, ADR 102).** Właściciel zgłosił „słabo Ci idzie” po treningu na innej siłowni. Błąd był w obu klientach i dotyczył trzech podpowiedzi: „Ostatnio słabiej”, „Ostatnio dobrze Ci idzie” i „Dziś spróbuj”. Od siebie: wolne ciężary nadal liczą się do rekordu z każdej siłowni, a „Ostatnio słabiej” porównuje w tym samym miejscu każde ćwiczenie.

**D-148 (2026-12-26) Pierwsze ustawienia zaraz po pierwszym planie (#540, ADR 103).** Właściciel poprosił o wybór „domyślnie albo wypełnij”. Oba klienty tak samo. Od siebie: sześć pytań bez domyślnej siłowni (potrzebuje mapy), a karta pokazuje się raz i tylko przed pierwszym treningiem.

**D-149 (2026-12-26) Trening jako obrazek (#510, ADR 104).** Oba klienty wysyłają ten sam obrazek z `shareCard`; PWA rysuje na canvas, apka przez `react-native-svg` i `expo-sharing` (nowy natywny build). Od siebie: bez siłowni i danych osoby, najwyżej siedem ćwiczeń.

**D-150 (2026-12-26) Tagi wyszukiwania dla wszystkich ćwiczeń wbudowanych (rozszerza #497).** Oba klienty: skróty, nazwy angielskie i potoczne w `exerciseAliases.ts`, bez zmian w bazie; działają też dla własnych ćwiczeń o takiej nazwie. Właściciel: tag waży mniej niż nazwa (dotąd tyle samo) i należy tylko do tego samego ćwiczenia, nigdy do podobnego („rdl” to nie martwy ciąg jednonóż). Od siebie: dokładna nazwa partii nie łapie już literówek innej partii („triceps” pokazywał ćwiczenia na biceps). Przy okazji pytanie o cel tygodniowy (ADR 103) ma też „1 trening”.

**D-151 (2026-12-26) Własne zdjęcie maszyny (#502, ADR 105).** Oba klienty: w treningu z siłownią okno zdjęć ćwiczenia ma zakładkę „Moje zdjęcie”; jedno na parę ćwiczenie i siłownia, prywatne, tylko online. PWA oddaje wybór źródła przeglądarce (jeden przycisk), apka ma „Zrób zdjęcie” i „Wybierz z galerii”. Nowe zależności apki: `expo-image-picker`, `expo-image-manipulator` (nowy natywny build). Wybór bazy zamiast magazynu plików: Claude, właściciel oddał decyzję.

**D-152 (2026-12-26) Prostsze teksty w całej aplikacji (ADR 106).** Oba klienty mają te same nowe nazwy w ustawieniach, krótsze opisy, komunikaty „Nie udało się …” z podpowiedzią, co zrobić, i samouczki bez zbędnych słów. Filtr „Dla każdego” (dawniej „Uniseks”) widać tylko, gdy jest taki plan. Wyjątek: edytor planu na komputerze (tylko PWA) zostaje przy „Kliknij”. Starsze wpisy w PARYTET.md cytują dawne nazwy, listę zmian ma ADR 106.

**D-153 (2026-12-26) Panel admina tylko w PWA (ADR 107).** Używa go jedna osoba, a PWA działa na telefonie i komputerze, więc apka go nie dostaje. Admin otwiera panel w przeglądarce: Ustawienia, „Panel admina”.

**D-154 (2026-12-26) Admin zmienia plany z panelu, karta o zmianie w obu klientach (ADR 108).** Sam panel nadal tylko w PWA (D-153). Karta na Starcie ma w obu klientach tytuł „Twój plan się zmienił” (dawniej „Trener zmienił Twój plan”) i podpis: trener albo „Administrator GymGate”. Przełącznik w podsumowaniu wysyłki to teraz „Ustaw jako aktywny”, bo dłuższy tekst ucinał się na 320 px.

**D-155 (2026-12-26) W treningu jedno ćwiczenie na ekranie, pozostałe w zakładkach na górze (ADR 109).** Oba klienty; prośba właściciela („różne ekrany, a nie że są pod sobą”). Od siebie: superseria to jeden ekran, zakładki zastępują pasek postępu, zakończony trening zostaje listą.

**D-156 (2026-12-26) Reszta panelu admina tylko w PWA (ADR 110).** Podgląd aplikacji jak dana osoba, konta i wspólne siłownie są w przeglądarce (jak D-153). Apka nie wymaga zmian: osoba z zablokowanym kontem dostaje przy logowaniu komunikat z serwera, a otwarta sesja się kończy.

**D-157 (2026-12-27) Samouczek planów prowadzi po każdym dotknięciu (ADR 111) i drugi przegląd aplikacji.** Oba klienty: podpowiedzi przy treningu z planu, „Zacznij z tym planem” i na ekranach własnego planu; „Nowy trening” bez planu ma przycisk „Zobacz gotowe plany”; edycja zakończonego treningu nie dopisuje czasu, którego nikt nie podał. Tylko PWA: zapis w podglądzie „jak dana osoba” jest odrzucany z komunikatem (podgląd jest tylko w PWA, D-156), a nazwy i kafelki mieszczą się na ekranie 320 px.

**D-158 (2026-12-27) Start tylko z tym, co pomaga dziś, i „Wiedza o treningu” (ADR 112).** Oba klienty: „Twoje osiągnięcia” są w Statystykach, o wagę Start pyta jednym wierszem, gdy jej dziś brakuje, ankietę o plan można pominąć, a karta „Warto wiedzieć” proponuje nieprzeczytany artykuł. Teksty są w kodzie (`articles.ts`), więc działają offline.

**D-159 (2026-12-27) Gotowe plany w wariantach dni (ADR 113) i jaśniejszy przycisk.** Oba klienty: jedna karta z wyborem „Ile dni w tygodniu”, ankieta pyta o 2, 3, 4 albo 5–6 dni, przycisk brzmi „Dodaj do moich planów”. Starsza apka pokaże warianty jako osobne plany.

**D-160 (2026-12-27) Rekordy w Historii w jednej linii (#576).** Oba klienty: pod treningiem jest medal i „Rekord: X” albo „3 rekordy: X, Y, Z”, ucięte na końcu, zamiast pigułki i osobnej linii z nazwami.

**D-161 (2026-12-27) Zdjęcia aktywnego planu są pobierane z wyprzedzeniem.** Oba klienty (fixture `photoCache.json`): kolejność to trening w toku, aktywny plan, ulubione plany. Wcześniej plan aktywny, ale nie ulubiony, nie miał zdjęć offline przy pierwszym treningu. PWA pokazuje ikonę zamiast zepsutego obrazka; w apce expo-image zostawia puste pole.

**D-162 (2026-12-27) Sugestie tylko przy jasnych danych (ADR 114).** Oba klienty: domyślnie potrzebne są dwa zgodne treningi, każdy rodzaj podpowiedzi ma przełącznik, da się je wyłączyć przy jednym ćwiczeniu, a krok ciężaru i zakres powtórzeń aplikacja poznaje z historii. Przełożenia maszyn mają margines błędu, a wynik z innej siłowni nie ustala ciężaru tutaj. Badania i założenia: `docs/research/progression-suggestions.md`.

**D-163 (2026-12-27) Nagłówek trwającego treningu pokazuje całą nazwę.** Oba klienty: nazwa ma do dwóch linii (dzień planu stoi na jej końcu i był ucięty), a czas i „Zrobione” stoją pod nią. Zmienia układ z ADR 076.

**D-164 (2026-12-27) Gotowe plany w każdym wariancie i ankieta, która dopasowuje plan (ADR 115).** Oba klienty: 26 planów (nowe przychodzą z migracją), „Pośladki i całe ciało” to „Dół”, siedem pytań i do trzech partii, zmiany w planie są oznaczone. Ankieta otwiera się też z „Gotowe”. Od siebie: skróty 45 i 60 minut to 5 i 7 ćwiczeń. Starsza apka do aktualizacji nie proponuje kobietom planu na pośladki, bo szuka starej nazwy.

**D-165 (2026-12-27) „Samouczek” w menu z lewej (ADR 116).** Oba klienty: przycisk w bocznym menu otwiera listę sześciu samouczków, w tym nowe „Ćwiczenia”, „Historia i postępy” oraz „Podpowiedzi i przerwa”. Sekcja znika z Ustawień. Na komputerze (tylko PWA) przycisk stoi w stałym menu.

**D-166 (2026-12-27) Jedna karta na gotowy plan (ADR 117).** Oba klienty: „Kobieta / Mężczyzna” i liczbę dni przełącza się w karcie, filtr „Dla kogo” nad listą znika. Od siebie: wybrana osoba obowiązuje na wszystkich kartach.

**D-167 (2026-12-27) Bez długich myślników i ładniejsza lista ćwiczeń (ADR 118).** Oba klienty: teksty bez „—” i „–”, brak wartości to „brak”, pod gotowym planem „Kilka wariantów”, ćwiczenia dnia ze zdjęciem i partiami. Od siebie: pusty ciężar w edytorze serii to „?”.

**D-168 (2026-12-27) Podniesione kilogramy (#598, ADR 119, zmienia D-89).** Wybór właściciela: na końcu treningu i w Statystykach, za przyciskiem, a nie na widoku; hantle tak jak wpisane, przy masie ciała tylko dodany ciężar. Wygląd wybrany przez właściciela po odrzuceniu wagi szalkowej: liczba, rysunek i jedno zdanie, bez klikania. Od siebie: przy podciąganiu wspomaganym ciężar się nie liczy.

**D-169 (2026-12-27) Ekran nie gaśnie w treningu (#586).** Wybór właściciela: zawsze, bez ustawienia. PWA: Screen Wake Lock (`useScreenAwake`), apka: `expo-keep-awake`, które `expo` i tak instaluje. Tylko gdy ekran treningu w toku jest otwarty; po wyjściu i po zakończeniu telefon gaśnie jak zwykle.

**D-170 (2026-12-27) Własna kopia gotowego planu to „FBW 2 dni” (#593).** Wybór właściciela: bez „Kobieta” i „Mężczyzna”, z liczbą dni. Kopie zrobione wcześniej zachowują nazwę i dalej są rozpoznawane. Gdy nazwę ma już kopia drugiej osoby: „FBW 2 dni (kopia)”.

**D-171 (2026-12-27) Ciekawostka na Starcie (ADR 120, zmienia część D-168).** Prośba właściciela: podniesione kilogramy też na ekranie głównym, np. z ostatnich 3 tygodni. Karta tylko co jakiś czas i rysunki w jednym stylu zamiast sylwetek: też prośba właściciela. Od siebie: co czwarty dzień, za każdym razem inny okres, potem inna rzecz, pod podpowiedziami, bez karty przy treningu w toku; rysunki powstały z modeli 3D na CC BY 4.0 z podpisem autora.

**D-172 (2026-12-27) Rzeczy to kreskówki w jednej palecie (ADR 121, zmienia część D-171).** Prośba właściciela: nie pod realistyczne, w jednej kolorystyce. Zielenie aplikacji, Fluent Emoji (MIT) plus własna pralka i wieża Eiffla, bez podpisu autora.

**D-173 (2026-12-28) Ćwiczenia w panelu admina (ADR 122), tylko PWA.** Prośba właściciela: widzieć wszystkie ćwiczenia, edytować je, dodawać zdjęcie początkowe i końcowe i zmieniać ćwiczenie osoby na wspólne z zachowaniem jej historii. Panel jest tylko w PWA (ADR 107); apka dostaje zmienione ćwiczenie i zdjęcia przez synchronizację, bez nowego buildu.

**D-174 (2026-12-28) Scalanie duplikatów ćwiczeń (ADR 123), panel tylko w PWA.** Prośba właściciela: gdy ktoś doda to samo ćwiczenie pod inną nazwą, admin scala je z właściwym, a historia przechodzi. Apka dostaje przeniesione pozycje i plany przez synchronizację, zanim usunie duplikat. Operacje wysłane po pracy offline ze starym id serwer kieruje na właściwe ćwiczenie, więc nie potrzeba nowego buildu.

**D-175 (2026-12-28) PWA zapisuje zmianę, zanim ją wyśle (ADR 124), zmiana tylko w PWA.** Prośba właściciela: żadna seria ani ciężar nie mogą zginąć. PWA gubiła zmianę, gdy system zabił ją podczas wysyłania albo gdy zamiast serwera odpowiedziała strona Wi-Fi lub hostingu. Apka tego błędu nie miała: zmiana i wpis w kolejce to jedna transakcja; doszedł test w `push.test.ts`.

**D-176 (2026-12-29) Trening może być poza celem tygodnia (#611, ADR 125).** Prośba właściciela: o tym, czy trening się liczy, decyduje użytkownik, na planie i na każdym treningu; aplikacja o to nie pyta. Oba klienty tak samo. Od siebie: „Inne treningi” to najwyżej trzy ciche wiersze i tylko pod aktywnym planem, a w „Trenuj” dalsze ulubione zwijają się do „Pozostałe plany”. Różnica: w PWA przełącznik planu wymaga internetu, jak każda zmiana planu.

**D-177 (2026-12-29) Szacowany czas treningu i ćwiczenia (#612, ADR 126).** Prośba właściciela: ile mniej więcej zajmie dzisiejszy trening na Starcie i ile zwykle trwa ćwiczenie w jego szczegółach, nic w trakcie treningu. Od siebie: 3 min na serię wielostawowego i 2 min izolowanego razem z przerwą, superseria z jedną wspólną przerwą, od trzech treningów tempo użytkownika. Ten sam wynik w obu klientach i w planerze na komputerze (tylko PWA, D-136).

**D-178 (2026-12-29) Timer ustawiany ręcznie w treningu (#607, ADR 127).** Prośba właściciela: jeden mały, widoczny przycisk, dowolny czas, niezależnie od serii, z gotowymi 1, 2, 3, 4 min. Oba klienty działają tak samo; różnica jak przy przerwie: dźwięk tylko w PWA, bo apka nie ma modułu audio, w apce wibracja i haptyk. Od siebie: sygnał słucha ustawienia „Dźwięk na koniec”, które w PWA widać teraz zawsze; czas końca zapisany na urządzeniu; bez powiadomienia i bez odliczania w Live Activity, jak przerwa (nowa zależność albo zmiana widgetu).

**D-179 (2026-12-29) Karta „Luźny trening” na Starcie (ADR 129).** Prośba właściciela: treningi dodatkowe, poza celem tygodnia, w osobnym polu na Starcie, z chwytliwą nazwą, także po skończonym treningu. Od siebie: taki trening zrobiony jako pierwszy nie chowa już głównego planu na dziś.

**D-180 (2026-12-29) Ćwiczenia na czas (#591, ADR 128).** Prośba właściciela: plank i podobne liczą się czasem, każdy może przełączyć dowolne ćwiczenie u siebie, stare serie zostają powtórzeniami. Oba klienty liczą tak samo (`timedSets.json`). Od siebie: dopóki nie ma żadnej serii na czas, szczegóły ćwiczenia pokazują dalej stare wyniki z powtórzeń. Po aktualizacji apka raz pobiera wszystko od nowa, bo starsza wersja gubiła nowe pola. Po obejrzeniu ekranów właściciel chciał najpierw ustawić czas: „Licz czas” otwiera cel, liczy dopiero „Start”; cel otwarty, ale niewystartowany, też wraca po zamknięciu aplikacji (od siebie). W treningu na wzór przerwy i timera: dźwięk przy znaku ma tylko PWA, apka wibruje, a przy zablokowanym telefonie sygnału nie ma. Ekran blokady nie proponuje serii takiego ćwiczenia, bo jedno dotknięcie zapisałoby powtórzenia, których nie było.

**D-181 (2026-12-29) Liczy się każdy ukończony trening (ADR 130, uchyla D-176).** Prośba właściciela: bez „poza celem tygodnia”, każdy trening wchodzi do licznika tygodnia i serii. Od siebie: karta „Luźny trening” pokazuje teraz inne własne plany, najpierw ulubione; kolumna `outside_goal` zostaje nieużywana.

**D-182 (2026-12-29) Polskie nazwy pięciu ćwiczeń i cztery nowe (ADR 131).** Prośba właściciela: deska, deska bokiem, łódka na plecach, spacer farmera, martwy robak; nowe: wspinaczka w podporze, superman, krzesełko przy ścianie, zwis na drążku. Dawne, angielskie i potoczne nazwy to niewidoczne słowa wyszukiwarki, w obu klientach te same. Od siebie: nowych ćwiczeń nie ma w gotowych planach, a do czasu akceptacji zdjęć są bez zdjęć; nazwy w istniejącej bazie zmienia skrypt uruchamiany ręcznie.

**D-183 (2026-12-29) Narzędzia administratora (ADR 132).** Prośba właściciela: wszystko w jednym miejscu, z własnym paskiem i menu, i zawsze widać, co się edytuje. Są tylko w PWA, więc apka się nie zmienia.

**D-184 (2026-12-29) Trzy zgłoszenia ze Statystyk i ustawień (ADR 133, 134, 135).** Prośba właściciela: bez trzech pól do wyboru w Statystykach, większy ciężar domyślnie po trzech seriach u górnej granicy, zrozumiałe funty na maszynach. Od siebie: „Które serie liczyć” znika, bo rozgrzewka i tak się nie liczy, a lista kg/lb pokazuje wszystkie zrobione ćwiczenia. Oba klienty działają tak samo.

**D-185 (2026-12-29) Kg albo lb tylko w treningu (ADR 137).** Prośba właściciela: bez okna w ustawieniach, a aplikacja ma sama pamiętać jednostkę osobno na każdej siłowni i maszynie. Od siebie: gdy na urządzeniu nic nie wybrano, jednostkę widać po ciężarach z historii, więc PWA, apka i nowy telefon wiedzą to samo. Oba klienty działają tak samo.

**D-186 (2026-12-29) Animacje w całej aplikacji (ADR 138, #613).** Prośba właściciela: 16 animacji z podglądu, działających w każdym motywie. Różnice apki: przejścia ekranów i zamykanie okien robi system, a na Androidzie ekran wjeżdża z prawej. Motywy, które tylko kolorowały zakładkę dolnego paska, mają teraz za nią pigułkę. Od siebie: przełączenie kg na lb i z powrotem daje tę samą liczbę (wcześniej 62,5 wracało jako 62,51).

**D-187 (2026-12-29) Ustawienia w trzech krótkich ekranach, wibracja tylko po włączeniu (ADR 139, #636, #639).** Prośba właściciela: prostsze menu ustawień i wibracja na koniec czasu tylko dla tych, którzy ją włączą. Apka wibrowała dotąd zawsze, teraz domyślnie nie. Konto otwiera się z karty profilu, jak w PWA. Różnice: dźwięk na koniec ma tylko PWA, a tam, gdzie przeglądarka nie umie wibrować (iPhone), PWA nie pokazuje nic o wibracji. Od siebie: pasek czasu przy przerwie i timerze zawsze zaczyna od pełnego.

**D-188 (2026-12-29) Dziennik aktywności jest tylko w panelu admina w PWA (ADR 140, #637).** Zapisuje go serwer, więc obejmuje też to, co ludzie robią w apce, bez nowej wersji. Zmiany zrobione bez internetu trafiają do niego po synchronizacji, z prawdziwą godziną. Apka się nie zmienia.

**D-189 (2026-12-29) Puste miejsca zachęcają (ADR 141).** Prośba właściciela według zaakceptowanych makiet: okno „Nowy trening”, Start, Historia, Statystyki, Waga, Moje plany i pusty trening, a do tego podobne miejsca w innych ekranach. Od siebie: X na karcie Startu zastępuje „Pomiń”, nowa osoba dostaje podpowiedzi ćwiczeń z gotowych planów, a filtr bez wyników ma przycisk „Pokaż wszystkie ćwiczenia”. Oba klienty działają tak samo.

**D-190 (2026-12-30) Karta o dzienniku aktywności na Starcie (ADR 142).** Zgoda właściciela: ludzie czytają o dzienniku, zanim ruszy 7 stycznia 2027. Karta jest w obu klientach; starsze wersje apki jej nie mają.

**D-191 (2026-12-30) „Ostatnio słabiej” po dwóch lub trzech lżejszych treningach, rysunek przy podniesionych kilogramach (#662, #660, ADR 143).** Zgłoszenia właściciela, oba klienty tak samo. Sam wybrałem próg: dwa treningi z rzędu, a ciężar użyty czwarty raz jest już zwykły. Zmienia D-125 (tekst i moment) oraz przycisk z ADR 119.

**D-192 (2026-12-30) „Pomiń ćwiczenie” i „Zobacz historię” w menu ćwiczenia (#653, #657, ADR 144).** Zgłoszenia właściciela, oba klienty tak samo. Sam wybrałem: „Pomiń” zastępuje „Usuń” tylko dla ćwiczenia z planu bez serii, a historia otwiera się w oknie nad treningiem.

**D-193 (2026-12-30) „Gotowe” w motywach na dole, czas i timer w ramce (#655, #654).** Zgłoszenia właściciela, oba klienty tak samo. „Gotowe” to teraz duży przycisk pod motywami, zawsze widoczny; przykładowy „Zapisz serię” zniknął z podglądu, bo wyglądał jak prawdziwy. Czas treningu ma ramkę, a pigułki przerwy i timera ramkę w kolorze akcentu.

**D-194 (2026-12-30) Bez karty o dzienniku na Starcie (ADR 145).** Polecenie właściciela, oba klienty. Zmienia D-190. Polityka i data startu zapisu bez zmian.

**D-195 (2026-12-30) „Moje zdjęcie” w menu ćwiczenia (#656, #608, ADR 146).** Miniatura otwiera wszędzie te same zdjęcia ćwiczenia, a własne zdjęcie z siłowni ma pozycję w menu „⋯”. Oba klienty tak samo. Zmienia D-151 (zakładka w oknie zdjęć).

**D-196 (2026-12-30) Zły ciężar na nowej maszynie poprawiamy w następnej serii (#659, ADR 147).** Oba klienty tak samo, wspólny fixture. Progi wybrałem sam: 3 powtórzenia ponad zakres albo 2 poniżej.

**D-197 (2026-12-30) „Połącz siłownie” w Ustawieniach (#633, ADR 148).** Oba klienty tak samo. Każdy sam łączy swoje ręcznie wpisane nazwy; historii nikomu nie zmieniamy migracją.

**D-198 (2026-12-30) Ustawienia podpowiedzi na koncie (#592, ADR 149).** PWA i apka mają te same. Wysyłamy tylko zmianę, więc dwa urządzenia nie cofają sobie ustawień. Przerwa, krok ciężaru, jednostka i wygląd zostają na urządzeniu.

**D-199 (2026-12-30) PWA pobiera tylko zmienione treningi (#585, ADR 150).** Tylko PWA: apka od początku pobiera same zmiany przez `GET /api/sync/pull`.

**D-200 (2026-12-30) Krótsze menu „⋯” ćwiczenia (#634, ADR 151).** Oba klienty: zdjęcie, zapis czasu i superseria pod „Więcej”, bez „Anuluj”. „Gotowe” zawsze widoczne w podsumowaniu zmieniło się tylko w PWA, apka już tak miała.

**D-201 (2026-12-30) Start z kafelkami i wąskim artykułem (#641, #629, ADR 152).** Oba klienty tak samo. Artykuł tylko po treningu, dzień po nim albo po zrobionym tygodniu, najwyżej jeden nowy na tydzień; co było pokazane, pamięta urządzenie.

**D-202 (2026-12-30) Talerze na sztangę (#588, ADR 153).** Oba klienty tak samo, domyślnie wyłączone. Przełącznik i waga gryfu są na urządzeniu, sztangę poznajemy po nazwie ćwiczenia.

**D-203 (2026-12-30) Serie rozgrzewkowe (#587, ADR 154).** Oba klienty tak samo, opcja domyślnie wyłączona, na urządzeniu. Lokalna baza ma kolumnę `warm_up`, a po aktualizacji pierwsza synchronizacja pobiera wszystko od nowa, bo starsze wersje gubiły to oznaczenie.

**D-204 (2026-12-30) „Ta sama maszyna?” w innym oddziale sieci (#658, ADR 155).** Oba klienty tak samo, bez zmian na serwerze: „Tak” zapisuje istniejące „jak zwykle”, sieć rozpoznaje nazwa siłowni.

**D-205 (2026-12-30) Link do treningu (#661, ADR 156).** Oba klienty tak samo, tylko online. W apce podsumowanie i udostępnianie to jedno okno ze zmienianą treścią, bo dwa okna po kolei potrafią się zaciąć na iOS.

**D-206 (2026-12-30) 12 nowych artykułów w czterech częściach (#629, #594).** Oba klienty te same teksty i źródła. Lista „Wiedza o treningu” dzieli się na „Na początek”, „Trening”, „Odpoczynek” i „Jedzenie”, bo 18 pozycji to za dużo na jeden ciąg. Lżejszy tydzień (#594) to część artykułu „Ciężar stoi w miejscu”, bez osobnej funkcji: badania nie pokazują, że trzeba go robić regularnie.

**D-207 (2026-12-30) Zapas powtórzeń (#590, ADR 157).** Oba klienty tak samo, opcja domyślnie wyłączona, na urządzeniu. Pytanie pojawia się po zapisanej serii, a po ostatniej zaplanowanej następne ćwiczenie czeka na odpowiedź albo „Pomiń”. Migracja 0022 czyści kursor, żeby apka dociągnęła odpowiedzi zapisane przed aktualizacją.

**D-208 (2026-12-30) Zapas zaczyna od 2 (#590, ADR 158).** Zastępuje pytanie z D-207, w obu klientach tak samo. Seria zapisuje się z zapasem 2, a „zapas 2” przy serii to przycisk do zmiany. Seria zapisana z ekranu blokady też dostaje 2. W podpowiedziach 2 niczego nie zmienia, liczą się dopiero 3 i więcej albo 0.

**D-209 (2026-12-30) Bez opcji zapasu nie widać (#590, ADR 159).** Przy wyłączonej opcji „Zapas powtórzeń” żadna seria nie pokazuje zapasu ani przycisku, także zapisana wcześniej z zapasem. Oba klienty tak samo.

**D-210 (2026-12-30) Zdjęcie treningu z każdą serią (ADR 160).** Oba klienty rysują to samo: podniesione kilogramy z rysunkiem, czas, liczbę serii i wszystkie serie z ciężarami. Okno pokazuje podgląd przed wysłaniem, zdjęcie jest nad linkiem. Wspólny opis: `shareCard.json`.

**D-211 (2026-12-30) Przy oszczędzaniu energii bez animacji (ADR 161).** Apka czyta tryb z systemu przez `expo-battery` (wymaga nowego builda), PWA rozpoznaje go po liczbie klatek na sekundę. Lżejsze krzywe i brak rozmycia dotyczą tylko PWA, bo w apce animacje i tak idą poza wątkiem JS.

**D-212 (2026-12-30) Rekord na maszynie osobno i przez ustalony przelicznik (ADR 162).** W ćwiczeniu na maszynach wynik bije wcześniejsze z tej samej maszyny; na innej maszynie dopiero po 3 treningach na niej, a przy pewnym przeliczniku także wtedy, gdy żadna inna nie ma wyraźnie lepszego wyniku. Oba klienty i publiczna strona tak samo. Wspólny opis: `workoutRecords.json`.

**D-213 (2026-12-30) Maszyna z innego oddziału sieci (ADR 163).** „Ta sama maszyna?” pyta też o maszynę z nazwą i działa, gdy zwykła siłownia jest z innej sieci; „Tak” ustawia dokładnie tę maszynę. „Na której maszynie?” pokazuje maszyny z innych oddziałów. Oba klienty tak samo. Wspólny opis: `machineSetups.json`, `machineRatio.json`, `gymSearch.json`.

**D-214 (2026-12-30) Strona siłowni (ADR 164).** Oba klienty pokazują „Strona siłowni” pod wybraną siłownią. Pinezkę i link ustawia tylko panel administratora, a on jest tylko w PWA (ADR 107).

**D-215 (2026-12-31) Zmiana siłowni w historii, rysunki artykułów, „Dzisiejszy trening” (#695, #691, #693).** W zakończonym treningu ikonka kalendarza znika, a pod siłownią jest przycisk „Zmień siłownię, datę lub czas”; bez siłowni widać „Nie podano”. Każdy artykuł ma swój rysunek (`picture` w `articles.json`), na Starcie i na liście. Na Starcie zamiast „Dziś” jest „Dzisiejszy trening”. Oba klienty tak samo.

**D-216 (2026-12-31) „Moje maszyny” (#694, ADR 165).** Ze Statystyk otwiera się lista maszyn według siłowni albo ćwiczenia: brama i inny wspólny sprzęt osobno od maszyn do jednego ćwiczenia. Każdą można nazwać, dodać jej zdjęcie i zmienić jej ćwiczenia. Zakładka „Maszyny” ćwiczenia pokazuje siłownie i maszyny ze zdjęciami już od jednej maszyny. Zamiast „Standardowa” i „Przełożenie jak zwykle” jest nazwa sprzętu i pytanie, czy ten sam ciężar jest tak samo ciężki. Zdjęcie w apce: aparat albo galeria, w PWA wybór pliku; pełne zdjęcie wymaga internetu, małe działa offline.

**D-217 (2026-12-31) Nowa maszyna bez okna (ADR 166).** Okno „Inna maszyna niż ostatnio” znika. Karta mówi, ile było gdzie indziej, a o to, czy jest tak samo ciężko, pyta dopiero po pierwszej zbliżonej serii. Błędne „Tak” poprawia się samo. Własne wyniki na maszynie są zawsze ważniejsze od przeliczonych.

**D-218 (2026-12-31) Gotowe maszyny (ADR 167).** Administrator robi z maszyny użytkownika kopię dla wszystkich, bez autora. Na treningu i w oknie maszyny wybiera się gotową jednym dotknięciem albo dodaje swoją. Inne kluby sieci to tylko propozycja. Panel administratora jest tylko w PWA (D-156).

**D-219 (2026-12-31) Maszyna ustawia się sama (ADR 168).** Ćwiczenie zaczyna na ostatniej maszynie z tej siłowni, a maszyna bez nazwy sama bierze najczęściej wybieraną gotową. Karta pokazuje nazwę i zdjęcie, o nic nie pyta; zmiana jest w „⋯”. Marka i zdjęcie od administratora są w panelu, tylko w PWA (D-156); apka pokazuje markę na liście gotowych.

**D-220 (2026-12-31) Marka maszyny i nic nie wyskakuje samo (ADR 169).** Przy dodawaniu maszyny i w jej oknie można podać markę: nadaje nazwę i pokazuje maszyny tej marki z innych siłowni. Gdy nie wiadomo, która to maszyna, albo ciężar jest mocno inny, karta pokazuje jedną linijkę, którą można pominąć. Dotyczy tylko maszyn i wyciągów, nie wolnych ciężarów.

**D-221 (2026-12-31) Filtry ćwiczeń pod jedną ikonką i narysowana sztanga (ADR 170, 171).** Ikonka obok wyszukiwarki pokazuje liczbę filtrów, a okno ma ciało do dotykania i kafelki partii. Pod wyborem serii jest jedna narysowana sztanga z dużym napisem „20 + 15”. Kafelki poprzedniego i następnego ćwiczenia mają jedną linijkę, żeby trening mieścił się bez przewijania. Menu ćwiczenia i okno maszyny to spokojna lista zamiast dużych przycisków. Konto w PWA ma wiersze i okna jak apka.

**D-222 (2026-12-31) Karty dnia na Starcie (ADR 172).** Pod treningiem jest wykres postępu albo dwie krótkie karty, codziennie inne, żeby ekran był pełny: rekord, postęp z wykresem, bliski okrągły ciężar, tygodnie z rzędu, ciekawostka, a po przerwie ciężar sprzed niej. Niżej dwa kafelki: ten tydzień i jeden artykuł. Znikają kafelki „Na dziś”, „Ćwiczenia” i drugi kafelek o artykułach. Tak samo w PWA.

**D-223 (2027-01-01) Ustawienia treningu na koncie (ADR 173).** Zapas, rozgrzewka, talerze, przerwa, zapisywanie wagi, krok ciężaru i jednostka statystyk są te same w PWA i apce. Czego konto nie ma, to wysyła urządzenie, więc nikt nie traci ustawień. Dźwięk, wibracja, sylwetka i motyw zostają na urządzeniu.

**D-224 (2027-01-01) Trener i admin zmieniają ustawienia innej osoby (ADR 174).** U podopiecznego jest trzecia zakładka „Ustawienia”, a pod ćwiczeniem w „Postępach” jego ustawienia. Każdy wybór zapisuje się od razu, bez okien. Podopieczny widzi na Starcie jedną kartę „Trener zmienił ustawienia” i może wszystko cofnąć. Zmianę admina (tylko PWA) widać w dzienniku panelu, nie u tej osoby. Zgoda na trenera i polityka prywatności mówią o ustawieniach.

**D-225 (2027-01-01) Trener widzi i zmienia wagę i siłownię za zgodą podopiecznego (ADR 175).** Zgodę daje przyjęcie nowego zaproszenia albo przełącznik „Trener widzi wagę i siłownię” w Ustawieniach podopiecznego; tam też się ją cofa. Obecni podopieczni mają ją wyłączoną i nikt ich o to nie pyta. Trener ma wtedy w „Ustawieniach” podopiecznego wagę z wykresem i domyślną siłownię. Admin widzi i zmienia domyślną siłownię, nigdy wagę.

**D-226 (2027-01-01) Zgłoszenia w panelu admina (ADR 176).** Admin widzi w „Dzienniku” uwagi wysłane z PWA i apki, oznacza je jako zrobione albo odrzucone, może poprawić ich opis i wszystko cofnąć. Trzyma je dalej GitHub, a panel nie mówi, kto je wysłał. Tylko PWA, jak cały panel; wysyłanie uwag w apce się nie zmienia.

**D-227 (2027-01-02) Dolny pasek niżej (#722).** Pod paskiem zakładek i paskiem treningu zostaje 20 px zamiast 34 na iPhonie z paskiem systemowym, a 8 zamiast 16 tam, gdzie go nie ma. Oba klienty tak samo. W apce na Androidzie zostaje cały margines systemu, bo zajmują go przyciski.

**D-228 (2027-01-02) Jeden tryb edycji zakończonego treningu (#721).** Ołówek i przycisk „Edytuj trening” włączają ten sam tryb: nazwa, data, czas, siłownia i notatki są wierszami do dotknięcia, a niżej zmienia się ćwiczenia i serie. Zastępuje przycisk „Zmień siłownię, datę lub czas” z D-215. Notatkę można teraz dodać także po treningu. Oba klienty tak samo.

**D-229 (2027-01-02) Trener zostawia sugestię przy ćwiczeniu, na następny trening (ADR 177, #720).** W „Postępach”, na ćwiczeniu podopiecznego, przycisk „Dodaj sugestię podopiecznemu” otwiera krótkie okno: ciężar, powtórzenia i notatka, jeśli trener chce. Na następnym treningu z tym ćwiczeniem ciężar wygląda jak zwykła podpowiedź („Spróbuj +5 kg”), bez słowa o trenerze, a notatka ma podpis „Uwaga od trenera”. Po tym treningu znika sama. Oba klienty tak samo; u podopiecznego działa offline.

**D-230 (2027-01-02) Ekran ćwiczenia podopiecznego: jeden przycisk „Filtruj”.** Okres i miarę wykresu oraz kolejność treningów trener wybiera w oknie; na ekranie zostaje tylko wybrany okres. „Ustawienia ćwiczenia” stoją zaraz pod przyciskiem sugestii, nad wykresem. Życzenie właściciela: ekran był przeładowany. Własne statystyki użytkownika bez zmian. Oba klienty.

**D-231 (2027-01-02) Trener ustawia serie i powtórzenia w planie podopiecznego.** Plan dalej nie przechowuje serii (ADR 095, pkt 6): przycisk „3 × 6-8” przy ćwiczeniu pokazuje i zmienia ustawienie tego ćwiczenia u podopiecznego (ADR 174), to samo w każdym planie. Zapisuje się od razu, nie czeka na wysłanie planu, i ekran o tym mówi. Bez własnego wyboru widać zakres domyślny, przesunięty do tego, ile powtórzeń ta osoba zwykle robi (ADR 114), czyli ten sam co na treningu; tak samo w planerze na komputerze. Wspólna logika: `shared/parity/personSets.json`. Oba klienty.

**D-232 (2027-01-02) Przeciąganie ćwiczeń z biblioteki do planu, tylko PWA na komputerze.** Ćwiczenie trafia tam, gdzie pokazuje linia, nigdy między dwa z superserii; puszczone poza planem nic nie zmienia. Kliknięcie dalej dodaje na koniec. Tylko mysz: palec przewija listę. Apka i telefon nie mają biblioteki obok planu, więc nie mają czego przeciągać. Plus przy dodawaniu ćwiczenia jest większy w obu klientach (44 px, w bibliotece 40 px, klika się cały wiersz).

**D-233 (2027-01-02) Skrót planu usunięty (ADR 178, zastępuje ADR 024).** Decyzja właściciela: odkąd plany mają dni, trening nazywa się jak dzień („Trening A”), a plan bez dni jak plan. Nie ma pola, skrótu na karcie ani w wyszukiwarce. Kolumna i API zostają dla starszych wersji apki. Oba klienty.

**D-234 (2027-01-02) Własną siłownię da się zmienić i usunąć.** W wyborze siłowni własna jest od razu na liście, z ołówkiem: nazwa, adres i „Usuń siłownię” po pytaniu. Treningi zostają z nazwą siłowni, znikają maszyny dodane w niej i ich zdjęcia. Zmiana adresu kasuje starą pinezkę. Siłowni wspólnej użytkownik nie zmienia. PWA robi to tylko z internetem, apka także bez (`gym.update`, `gym.delete`).

**D-235 (2027-01-02) Filtr siłowni pod zakładkami ćwiczenia na telefonie.** W jednym rzędzie z czterema zakładkami ucinał ich nazwy, gdy ćwiczenie było robione na dwóch siłowniach. Od 640 px szerokości stoi dalej obok. Oba klienty tak samo.

**D-236 (2027-01-02) Trening mówi więcej sam z siebie (ADR 185).** Otwarte ćwiczenie pokazuje „0 z 3 serii · 6-8 powt.”, a następna seria „ostatnio 92,5 kg × 7”. Przy wyniku mocno większym niż zwykle jest cicha linijka „600 kg? Ostatnio 60 kg. Popraw”; seria i tak się zapisuje, a pomyłka między dwoma zwykłymi treningami nie psuje podpowiedzi. „Zacznij” przy innym dniu w czasie treningu pyta, czy wrócić, czy zakończyć i zacząć nowy; trwający trening bez serii znika. Oba klienty tak samo.
