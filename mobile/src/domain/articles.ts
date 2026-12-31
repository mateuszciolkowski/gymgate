// TODO(OQ-6): short built-in texts are the interim form of the articles.
import { localDayString } from "./workoutDates";

/**
 * "Wiedza o treningu" (#579, ADR 112): short articles kept in the app, so they open without internet. Every claim from
 * research has its source under the article. Same as the PWA's frontend/src/utils/articles.ts, checked by shared/parity/articles.json.
 */
export interface ArticleSource {
  label: string;
  url: string;
}

/** The parts of the list, in this order. */
export const ARTICLE_GROUPS = [
  { id: "start", title: "Na początek" },
  { id: "training", title: "Trening" },
  { id: "recovery", title: "Odpoczynek" },
  { id: "food", title: "Jedzenie" },
] as const;

export interface Article {
  id: string;
  group: (typeof ARTICLE_GROUPS)[number]["id"];
  /** Its line drawing, one path on a 24 × 24 grid. */
  picture: string;
  title: string;
  lead: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
  sources: ArticleSource[];
}

export const ARTICLES: Article[] = [
  {
    id: "plan",
    group: "start",
    picture: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 3h6v4H9zM9 12h6M9 16h4",
    title: "Jak ułożyć plan treningowy",
    lead: "Dobry plan to pięć prostych decyzji. Zacznij od liczby dni, na którą naprawdę masz czas.",
    sections: [
      {
        heading: "Ile dni w tygodniu",
        paragraphs: [
          "WHO zaleca dorosłym ćwiczenia wzmacniające wszystkie główne grupy mięśni co najmniej 2 dni w tygodniu. To dobry punkt wyjścia.",
          "Wybierz tyle dni, ile utrzymasz przez kilka miesięcy. Dwa treningi co tydzień są lepszym planem niż pięć, z których robisz jeden.",
        ],
      },
      {
        heading: "Jak podzielić dni",
        paragraphs: [
          "2 lub 3 dni: całe ciało na każdym treningu. 4 dni: góra i dół na zmianę. 5 lub 6 dni: pchanie, przyciąganie i nogi.",
          "To praktyczny podział, a nie reguła. Chodzi o to, żeby każda duża grupa mięśni pracowała co najmniej dwa razy w tygodniu.",
        ],
      },
      {
        heading: "Jakie ćwiczenia",
        paragraphs: [
          "W całym tygodniu zmieść: coś, co wypychasz (np. wyciskanie), coś, co przyciągasz (np. wiosłowanie), przysiad lub wypychanie nogami, ćwiczenie na tył uda i pośladki oraz brzuch.",
          "Maszyny i wolne ciężary dają podobne efekty, więc wybierz te, na których czujesz się pewnie. Najważniejsze ćwiczenie rób na początku treningu, bo wtedy siła rośnie najlepiej.",
        ],
      },
      {
        heading: "Ile serii",
        paragraphs: [
          "Jeśli zależy Ci na masie mięśni, celuj w około 10 serii na grupę mięśni w tygodniu. Na początek wystarczy mniej.",
        ],
      },
      {
        heading: "Kiedy zmieniać plan",
        paragraphs: [
          "Daj mu co najmniej kilka tygodni. Gdy co tydzień robisz inne ćwiczenia, trudno sprawdzić, czy idziesz do przodu. Zmień ćwiczenie, gdy boli, gdy nie masz sprzętu albo gdy od dłuższego czasu stoi w miejscu.",
        ],
      },
    ],
    sources: [
      { label: "Światowa Organizacja Zdrowia, 2020: zalecenia aktywności fizycznej", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/" },
      { label: "American College of Sports Medicine, 2026: zalecenia treningu siłowego, przegląd 137 przeglądów badań", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" },
    ],
  },
  {
    id: "sets",
    group: "training",
    picture: "M4 20v-6M12 20V9M20 20V4",
    title: "Ile serii i powtórzeń robić",
    lead: "Na siłę i na masę robi się to trochę inaczej. Oto liczby z badań.",
    sections: [
      {
        heading: "Na masę mięśni",
        paragraphs: [
          "Liczy się suma z tygodnia: około 10 lub więcej serii na grupę mięśni. Czy dużo więcej serii daje jeszcze większe mięśnie, badania odpowiadają różnie, a zmęczenie na pewno rośnie.",
          "Zakres powtórzeń ma mniejsze znaczenie. Mięśnie rosną podobnie przy lekkim i przy dużym ciężarze, jeśli serie są wymagające.",
        ],
      },
      {
        heading: "Na siłę",
        paragraphs: [
          "Pomaga duży ciężar: co najmniej 80% tego, co podniesiesz jeden raz, po 2 lub 3 serie na ćwiczenie, co najmniej 2 razy w tygodniu.",
        ],
      },
      {
        heading: "Czy ćwiczyć do upadku",
        paragraphs: [
          "Nie trzeba. W badaniach serie do upadku nie dawały wyraźnie większych mięśni niż serie zakończone wcześniej.",
          "W praktyce kończ serię, gdy czujesz, że zostały Ci jedno do trzech powtórzeń. Zachowasz technikę i siły na następne serie.",
        ],
      },
      {
        heading: "Policz swoje serie",
        paragraphs: [
          "W zakładce Statystyki zobaczysz, ile serii zrobiła każda grupa mięśni w tygodniu.",
        ],
      },
    ],
    sources: [
      { label: "American College of Sports Medicine, 2026: zalecenia treningu siłowego, przegląd 137 przeglądów badań", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" },
      { label: "Schoenfeld i in., 2018: więcej serii a siła i masa mięśni u osób trenujących", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC6303131/" },
      { label: "Schoenfeld i in., 2017: lekki i duży ciężar, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/28834797/" },
      { label: "Refalo i in., 2023: trening do upadku a masa mięśni, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/36334240/" },
    ],
  },
  {
    id: "progress",
    group: "training",
    picture: "M3 17l6-6 4 4 8-8M15 7h6v6",
    title: "Kiedy dołożyć ciężar",
    lead: "Bez postępu ciało nie ma powodu się zmieniać. Postęp to nie tylko cięższa sztanga.",
    sections: [
      {
        heading: "Najpierw powtórzenia, potem ciężar",
        paragraphs: [
          "Wybierz zakres, np. od 8 do 12 powtórzeń. Zostań przy jednym ciężarze, aż zrobisz 12 w każdej serii. Wtedy dołóż najmniejszy możliwy krok i zacznij znowu od 8.",
        ],
      },
      {
        heading: "Powtórzenia też są postępem",
        paragraphs: [
          "W badaniu z 2022 roku jedna grupa dokładała ciężar, a druga powtórzenia. Po 8 tygodniach efekty były podobne. Jeśli nie masz mniejszych talerzy, dołóż powtórzenie.",
        ],
      },
      {
        heading: "Gdy stoisz w miejscu",
        paragraphs: [
          "Jeden słabszy trening nic nie znaczy. Gdy to trwa kilka tygodni, sprawdź po kolei: sen, jedzenie, długość przerw, a na końcu plan.",
          "Gdy nowy ciężar psuje technikę, wróć do poprzedniego. To nie jest krok w tył.",
        ],
      },
      {
        heading: "GymGate może to liczyć",
        paragraphs: [
          "Włącz „Podpowiedzi ciężaru” w Ustawieniach, w części Trening. Aplikacja zaproponuje ciężar na podstawie Twoich ostatnich treningów.",
        ],
      },
    ],
    sources: [
      { label: "Plotkin i in., 2022: dokładanie ciężaru albo powtórzeń, badanie", url: "https://peerj.com/articles/14142" },
      { label: "Schoenfeld i in., 2017: lekki i duży ciężar, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/28834797/" },
    ],
  },
  {
    id: "rest",
    group: "training",
    picture: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
    title: "Ile odpoczywać między seriami",
    lead: "Krótka przerwa męczy bardziej, ale to nie znaczy, że daje więcej.",
    sections: [
      {
        heading: "Co mówią badania",
        paragraphs: [
          "Analiza 9 badań pokazała niewielką przewagę przerw dłuższych niż minuta, jeśli chodzi o masę mięśni. Powyżej półtorej minuty dalszej różnicy nie było widać. Autorzy zaznaczają, że to wynik niepewny.",
        ],
      },
      {
        heading: "W praktyce",
        paragraphs: [
          "Odpoczywaj od półtorej do dwóch minut. W ciężkich ćwiczeniach na duże mięśnie, jak przysiad, odpocznij dłużej, jeśli tego potrzebujesz.",
          "Prosty sprawdzian: jeśli w następnej serii robisz dużo mniej powtórzeń, przerwa była za krótka.",
        ],
      },
      {
        heading: "Masz mało czasu?",
        paragraphs: [
          "Połącz w superserię dwa ćwiczenia na różne mięśnie, np. wyciskanie i wiosłowanie. Gdy jedne pracują, drugie odpoczywają.",
        ],
      },
    ],
    sources: [
      { label: "Singer i in., 2024: długość przerwy a masa mięśni, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/39205815/" },
    ],
  },
  {
    id: "technique",
    group: "start",
    picture: "M2 9.5v5M5 7v10M19 7v10M22 9.5v5M5 12h14",
    title: "Technika: na co zwrócić uwagę",
    lead: "Nie ma jednej idealnej techniki, ale jest kilka zasad, które pasują do każdego ćwiczenia.",
    sections: [
      {
        heading: "Pełny zakres ruchu",
        paragraphs: [
          "Opuszczaj i podnoś ciężar tak daleko, jak pozwala Ci na to kontrola nad ruchem. W badaniach pełny zakres dawał więcej siły i większe mięśnie nóg niż połowa ruchu. Nowsza analiza pokazuje mniejszą różnicę, więc jeśli coś ogranicza Twój ruch, niepełny zakres też ma sens.",
        ],
      },
      {
        heading: "Ciężar pod kontrolą",
        paragraphs: [
          "Opuszczaj go spokojnie, nie puszczaj. Nie odbijaj od klatki ani od podłogi. Jeśli musisz szarpać, ciężar jest za duży.",
        ],
      },
      {
        heading: "Tak samo w każdej serii",
        paragraphs: [
          "Ten sam ruch w każdym powtórzeniu to jedyny sposób, żeby porównać dziś z zeszłym tygodniem.",
        ],
      },
      {
        heading: "Nowe ćwiczenie",
        paragraphs: [
          "Zacznij od lekkiego ciężaru i zrób jedną lub dwie serie na próbę. Zdjęcia ruchu znajdziesz w zakładce Ćwiczenia. Nagraj się telefonem z boku albo poproś trenera na siłowni o spojrzenie.",
        ],
      },
      {
        heading: "Kiedy przerwać",
        paragraphs: [
          "Pieczenie mięśni jest normalne. Ostry ból, ból w stawie albo drętwienie to sygnał, żeby skończyć serię. Jeśli wraca, idź do lekarza lub fizjoterapeuty.",
        ],
      },
    ],
    sources: [
      { label: "American College of Sports Medicine, 2026: zalecenia treningu siłowego, przegląd 137 przeglądów badań", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" },
      { label: "Pallarés i in., 2021: pełny i niepełny zakres ruchu, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/34170576/" },
      { label: "Wolf i in., 2023: niepełny i pełny zakres ruchu, metaanaliza", url: "https://doaj.org/article/99e86b317bec40f5abc2f0008358737e" },
    ],
  },
  {
    id: "protein",
    group: "food",
    picture: "M12 3c3.5 0 6.5 5.5 6.5 10.5a6.5 6.5 0 01-13 0C5.5 8.5 8.5 3 12 3zM9 13.5a3 3 0 003 3",
    title: "Ile białka naprawdę potrzebujesz",
    lead: "Mniej, niż mówią reklamy. Jedna liczba wystarczy, żeby to policzyć.",
    sections: [
      {
        heading: "Liczba do zapamiętania",
        paragraphs: [
          "Około 1,6 g białka na kilogram masy ciała dziennie. W analizie 49 badań większa ilość nie dawała już dodatkowych mięśni. Osoba ważąca 75 kg potrzebuje więc około 120 g dziennie.",
        ],
      },
      {
        heading: "Skąd je wziąć",
        paragraphs: [
          "Liczy się suma z całego dnia. Mięso, ryby, jajka, nabiał, tofu i strączki w zupełności wystarczą. Odżywka białkowa to wygoda, a nie konieczność.",
        ],
      },
      {
        heading: "Trening jest ważniejszy",
        paragraphs: [
          "Dodatkowe białko dało w badaniach średnio 0,3 kg więcej masy beztłuszczowej. Większość efektu daje sam trening.",
        ],
      },
      {
        heading: "Kiedy zapytać lekarza",
        paragraphs: [
          "Przy chorobie nerek i w ciąży ilość białka ustal z lekarzem lub dietetykiem.",
        ],
      },
    ],
    sources: [
      { label: "Morton i in., 2018: białko a efekty treningu siłowego, metaanaliza 49 badań", url: "https://pubmed.ncbi.nlm.nih.gov/28698222/" },
    ],
  },
  {
    id: "firstTime",
    group: "start",
    picture: "M6 21V5a2 2 0 012-2h8a2 2 0 012 2v16M3 21h18M14 12v1.5",
    title: "Pierwszy raz na siłowni",
    lead: "Na początek wystarczy kilka ćwiczeń i lekki ciężar. Reszta przyjdzie z czasem.",
    sections: [
      {
        heading: "Co zabrać",
        paragraphs: [
          "Wodę, ręcznik, wygodne ubranie i czyste buty na zmianę. Kłódka do szafki też się przydaje.",
        ],
      },
      {
        heading: "Jakie ćwiczenia",
        paragraphs: [
          "Wybierz jedno na nogi, np. wypychanie na maszynie, jedno, w którym coś wypychasz, np. wyciskanie, i jedno, w którym coś przyciągasz, np. wiosłowanie. Maszyny i wolne ciężary są tak samo dobre.",
          "Pierwszy trening potraktuj jako naukę ruchu. Weź ciężar, który wydaje się za lekki.",
        ],
      },
      {
        heading: "Ile robić",
        paragraphs: [
          "Brytyjska służba zdrowia zaleca co najmniej 2 dni w tygodniu, po co najmniej 2 serie i 8 do 12 powtórzeń. Zacznij od mniejszej ilości i dokładaj z tygodnia na tydzień.",
          "Mało to też dużo. Osoby, które raz w tygodniu robiły po jednej ciężkiej serii 6 ćwiczeń, w pierwszym roku podnosiły o około 30 do 50% więcej.",
        ],
      },
      {
        heading: "Gdy czegoś nie wiesz",
        paragraphs: [
          "Zapytaj obsługę, jak ustawić maszynę. To zwykłe pytanie i słyszą je codziennie. Zdjęcia ruchu masz też w zakładce Ćwiczenia.",
        ],
      },
    ],
    sources: [
      { label: "NHS: jak poprawić siłę i gibkość", url: "https://www.nhs.uk/live-well/exercise/how-to-improve-strength-flexibility/" },
      { label: "Iversen i in., 2021: skuteczny trening, gdy brakuje czasu, przegląd", url: "https://pubmed.ncbi.nlm.nih.gov/34125411/" },
      { label: "Steele i in., 2023: siła przy małej liczbie treningów, dane 14 690 osób", url: "https://pubmed.ncbi.nlm.nih.gov/35591809/" },
    ],
  },
  {
    id: "comeback",
    group: "start",
    picture: "M4 12a8 8 0 108-8 8.5 8.5 0 00-6 2.6L4 9M4 4v5h5",
    title: "Wracasz po przerwie",
    lead: "Dwa tygodnie bez treningu to nie problem. Po kilku miesiącach zacznij lżej, a forma szybko wróci.",
    sections: [
      {
        heading: "Po dwóch, trzech tygodniach",
        paragraphs: [
          "W małym badaniu 20 trenujących osób po 2 tygodniach przerwy nie straciło siły nóg. W innym początkujący po 3 tygodniach przerwy skończyli z takim samym wynikiem jak ci, którzy nie przerywali.",
          "Wróć blisko dawnych ciężarów, tylko pierwszy trening zrób trochę lżejszy.",
        ],
      },
      {
        heading: "Po kilku miesiącach",
        paragraphs: [
          "Im dłuższa przerwa, tym większa strata, a po 65. roku życia jest większa. W badaniu z 10 tygodniami przerwy siła i mięśnie spadły, ale szybko wróciły w pierwszych 5 tygodniach treningu.",
          "Zacznij wyraźnie lżej i z mniejszą liczbą serii. Dokładaj przez kilka tygodni. Dokładnego procentu badania nie podają, więc kieruj się tym, czy ruch jest pewny.",
        ],
      },
      {
        heading: "Spodziewaj się zakwasów",
        paragraphs: [
          "Po przerwie mięśnie bolą bardziej. Drugi podobny trening boli już wyraźnie mniej.",
        ],
      },
      {
        heading: "Po chorobie lub kontuzji",
        paragraphs: [
          "Jeśli przerwa była przez chorobę, operację albo kontuzję, najpierw zapytaj lekarza lub fizjoterapeutę, od czego zacząć.",
        ],
      },
    ],
    sources: [
      { label: "Halonen i in., 2024: 10 tygodni przerwy w treningu, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/39364857/" },
      { label: "Bosquet i in., 2013: przerwa w treningu a siła, metaanaliza 103 badań", url: "https://pubmed.ncbi.nlm.nih.gov/23347054/" },
      { label: "Hwang i in., 2017: siła po 2 tygodniach przerwy, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/28328712/" },
      { label: "Ogasawara i in., 2011: trening z przerwami i bez przerw, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/21771261/" },
      { label: "Yu i in., 2026: dlaczego drugi trening boli mniej, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/43016582/" },
    ],
  },
  {
    id: "warmUp",
    group: "training",
    picture: "M12 3c1 3.5 5.5 5.5 5.5 11a5.5 5.5 0 01-11 0c0-2 1-3.7 2-4.7.3 1.7 1 2.7 2 3.2.3-3.5-.2-6.5 1.5-9.5z",
    title: "Jak się rozgrzać przed ciężką serią",
    lead: "Najlepiej tym samym ćwiczeniem, tylko lżej. Zajmie to kilka minut.",
    sections: [
      {
        heading: "Co robić",
        paragraphs: [
          "Zrób od jednej do trzech lżejszych serii ćwiczenia, które za chwilę wykonasz. Z każdą dokładaj ciężar i rób mniej powtórzeń.",
          "Przykład przed serią 80 kg: 40 kg na 8 powtórzeń, potem 65 kg na 4. To wskazówka z praktyki, bo idealnej liczby serii badania nie podają.",
        ],
      },
      {
        heading: "Nie za lekko",
        paragraphs: [
          "Sam bardzo lekki ciężar to za mało. W małym badaniu 15 mężczyzn zrobiło więcej pracy po 5 powtórzeniach z większym ciężarem niż po 15 z lekkim.",
        ],
      },
      {
        heading: "Kiedy wystarczy mniej",
        paragraphs: [
          "Najwięcej lżejszych serii zrób przed pierwszym ciężkim ćwiczeniem. Przed następnymi na te same mięśnie zwykle wystarczy jedna albo żadna.",
        ],
      },
      {
        heading: "A rozciąganie?",
        paragraphs: [
          "Krótkie, do minuty na mięsień, prawie nie zmienia siły. Dłuższe obniża ją na chwilę o około 4 do 7%, więc zostaw je na koniec.",
        ],
      },
      {
        heading: "Zapisz rozgrzewkę osobno",
        paragraphs: [
          "Włącz „Serie rozgrzewkowe” w Ustawieniach, w części Trening. Takie serie nie liczą się do rekordów ani statystyk.",
        ],
      },
    ],
    sources: [
      { label: "Ribeiro i in., 2020: rozgrzewka przed wyciskaniem i przysiadem, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/32971729/" },
      { label: "Viveiros i in., 2024: ciężka i krótka rozgrzewka, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/39593476/" },
      { label: "Chaabene i in., 2019: rozciąganie a siła, przegląd", url: "https://pubmed.ncbi.nlm.nih.gov/31849713/" },
      { label: "Iversen i in., 2021: skuteczny trening, gdy brakuje czasu, przegląd", url: "https://pubmed.ncbi.nlm.nih.gov/34125411/" },
    ],
  },
  {
    id: "weakDay",
    group: "training",
    picture: "M5 8h11a2 2 0 012 2v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4a2 2 0 012-2zM21 11v2M6.5 11v2",
    title: "Masz słabszy dzień. Co teraz?",
    lead: "Jeden gorszy trening to nie utrata siły. Zrób mniej serii i idź dalej.",
    sections: [
      {
        heading: "Wynik sam się waha",
        paragraphs: [
          "Gdy badacze dwa razy mierzyli największy ciężar u tych samych osób, wyniki różniły się zwykle o około 4%. Przy 100 kg to 4 kg, bez żadnej zmiany formy.",
        ],
      },
      {
        heading: "Najpierw zdejmij serie",
        paragraphs: [
          "Siłę można utrzymać nawet jednym treningiem w tygodniu i jedną serią ćwiczenia, jeśli ciężar zostaje ten sam. Dlatego przy braku czasu lub siły zrób mniej serii, a ciężar zostaw.",
        ],
      },
      {
        heading: "Kiedy zdjąć ciężar",
        paragraphs: [
          "Gdy nie robisz tylu powtórzeń co zwykle albo psuje się technika, zdejmij około 5 do 10% i dokończ trening. Dopasowanie ciężaru do dnia też buduje siłę.",
        ],
      },
      {
        heading: "Kiedy odpuścić",
        paragraphs: [
          "Przy gorączce, zawrotach głowy albo ostrym bólu nie trenuj. Jeden opuszczony trening niczego nie psuje.",
        ],
      },
    ],
    sources: [
      { label: "Grgic i in., 2020: jak powtarzalny jest test największego ciężaru, przegląd 32 badań", url: "https://pubmed.ncbi.nlm.nih.gov/32681399/" },
      { label: "Spiering i in., 2021: ile trzeba trenować, żeby utrzymać formę, przegląd", url: "https://pubmed.ncbi.nlm.nih.gov/33629972/" },
      { label: "Larsen i in., 2021: dopasowanie ciężaru do dnia, przegląd 14 badań", url: "https://pubmed.ncbi.nlm.nih.gov/33520457/" },
    ],
  },
  {
    id: "plateau",
    group: "training",
    picture: "M3 18l5-7h13M17 7l4 4-4 4",
    title: "Ciężar stoi w miejscu",
    lead: "Wolniejszy postęp jest normalny. Zanim zmienisz plan, sprawdź kilka rzeczy po kolei.",
    sections: [
      {
        heading: "Czy to na pewno zastój",
        paragraphs: [
          "Różnica kilku kilogramów między treningami może być przypadkiem. Patrz na ostatnie 3 lub 4 tygodnie, a nie na jeden dzień.",
          "Z czasem postęp zwalnia u każdego. W danych 14 690 osób po roku, dwóch latach krótkich treningów siła rosła już bardzo wolno.",
        ],
      },
      {
        heading: "Sprawdź po kolei",
        paragraphs: [
          "Sen: czy śpisz co najmniej 7 godzin. Jedzenie: czy nie chudniesz i czy jesz dość białka. Przerwy: czy odpoczywasz przed ciężką serią. Serie: czy robisz je co tydzień, czy często wypadają.",
          "To kolejność z praktyki: od rzeczy, które najłatwiej poprawić.",
        ],
      },
      {
        heading: "Zmień jedną rzecz",
        paragraphs: [
          "Dołóż jedną serię w tygodniu, zmień zakres powtórzeń albo zamień ćwiczenie na podobne. Tylko jedno naraz, wtedy wiesz, co pomogło.",
        ],
      },
      {
        heading: "Lżejszy tydzień",
        paragraphs: [
          "Możesz go zrobić, gdy czujesz zmęczenie: te same ćwiczenia, mniej serii. W małym badaniu początkujących dwa lżejsze tygodnie nie zmniejszyły efektów. Tydzień całkiem bez treningu nie zaszkodził mięśniom, ale siła nóg urosła trochę mniej.",
          "Nie ma dowodów, że lżejszy tydzień trzeba robić co kilka tygodni.",
        ],
      },
    ],
    sources: [
      { label: "Steele i in., 2023: siła przy małej liczbie treningów, dane 14 690 osób", url: "https://pubmed.ncbi.nlm.nih.gov/35591809/" },
      { label: "Pancar i in., 2026: lżejsze tygodnie u początkujących, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/41730991/" },
      { label: "Coleman i in., 2024: tydzień przerwy w środku planu, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/38274324/" },
      { label: "Grgic i in., 2020: jak powtarzalny jest test największego ciężaru, przegląd 32 badań", url: "https://pubmed.ncbi.nlm.nih.gov/32681399/" },
    ],
  },
  {
    id: "failure",
    group: "training",
    picture: "M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v5M12 16.5h.01",
    title: "Czy robić serie do upadku",
    lead: "Seria do upadku to taka, po której nie zrobisz już ani jednego powtórzenia. Rzadko jej potrzebujesz.",
    sections: [
      {
        heading: "Na siłę",
        paragraphs: [
          "Nie musisz. W analizie 15 badań siła rosła podobnie, czy serie kończyły się upadkiem, czy wcześniej.",
        ],
      },
      {
        heading: "Na masę mięśni",
        paragraphs: [
          "Seria powinna być wymagająca, bo mięśnie rosną lepiej, gdy kończysz blisko granicy. Samego upadku to nie wymaga: w 8-tygodniowym badaniu uda urosły tak samo przy jednym lub dwóch powtórzeniach w zapasie, a zmęczenie było mniejsze.",
        ],
      },
      {
        heading: "Jak ocenić zapas",
        paragraphs: [
          "Pod koniec serii zapytaj siebie, ile powtórzeń jeszcze by weszło. Na początku trudno trafić, ale to się ćwiczy.",
        ],
      },
      {
        heading: "Jeśli chcesz spróbować",
        paragraphs: [
          "Zrób tak ostatnią serię na maszynie albo w małym ćwiczeniu, np. uginaniu ramion. Nie rób tego w przysiadzie ani w wyciskaniu sztangi bez asekuracji.",
        ],
      },
    ],
    sources: [
      { label: "Grgic i in., 2022: serie do upadku i bez, metaanaliza 15 badań", url: "https://pubmed.ncbi.nlm.nih.gov/33497853/" },
      { label: "Robinson i in., 2024: zapas powtórzeń a siła i mięśnie, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/38970765/" },
      { label: "Refalo i in., 2024: 8 tygodni do upadku albo z zapasem, badanie", url: "https://pubmed.ncbi.nlm.nih.gov/38393985/" },
    ],
  },
  {
    id: "machines",
    group: "training",
    picture: "M5 21V3h14v18M3 21h18M12 3v6M9 9h6v3H9zM9 12h6v3H9zM9 15h6v3H9z",
    title: "Maszyny czy wolne ciężary",
    lead: "Mięśnie rosną podobnie. Wybierz to, na czym ćwiczysz pewnie i chętnie.",
    sections: [
      {
        heading: "Co mówią badania",
        paragraphs: [
          "W analizie 13 badań z udziałem 1016 osób nie było różnicy w masie mięśni ani w ogólnej sile.",
        ],
      },
      {
        heading: "Rośnie to, co ćwiczysz",
        paragraphs: [
          "Kto trenował ze sztangą i hantlami, bardziej poprawiał wyniki ze sztangą i hantlami. Jeśli zależy Ci na wyniku w przysiadzie, rób przysiady.",
        ],
      },
      {
        heading: "Kiedy maszyna",
        paragraphs: [
          "Gdy zaczynasz, ćwiczysz bez asekuracji albo chcesz skupić się na jednym mięśniu. Ruch jest prowadzony, więc łatwiej się go nauczyć.",
        ],
      },
      {
        heading: "Kiedy wolne ciężary",
        paragraphs: [
          "Gdy chcesz ćwiczyć też równowagę, masz mało sprzętu albo podoba Ci się praca ze sztangą. Możesz też łączyć jedno i drugie na jednym treningu.",
        ],
      },
    ],
    sources: [
      { label: "Haugen i in., 2023: wolne ciężary i maszyny, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/37582807/" },
      { label: "American College of Sports Medicine, 2026: zalecenia treningu siłowego, przegląd 137 przeglądów badań", url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823/" },
    ],
  },
  {
    id: "soreness",
    group: "recovery",
    picture: "M13 2L5 13h6l-1 9 8-12h-6z",
    title: "Zakwasy: trenować czy odpuścić",
    lead: "Zwykła bolesność mija sama. Są jednak objawy, z którymi trzeba iść do lekarza.",
    sections: [
      {
        heading: "Co jest normalne",
        paragraphs: [
          "Mięśnie bolą najmocniej od jednej do trzech dób po treningu, zwłaszcza po nowym ćwiczeniu lub przerwie. Zwykle mija to po kilku dniach.",
        ],
      },
      {
        heading: "Czy trenować",
        paragraphs: [
          "Lekka bolesność nie przeszkadza, a ruch na chwilę ją zmniejsza. Gdy boli mocno, przez dzień lub dwa ćwicz lżej albo wybierz inne mięśnie.",
        ],
      },
      {
        heading: "Co pomaga",
        paragraphs: [
          "Czas i spokojne zwiększanie ciężaru. Drugi podobny trening boli wyraźnie mniej. Masaż trochę łagodzi ból, a rozciąganie po treningu w analizie 99 badań nie pomogło.",
        ],
      },
      {
        heading: "Od razu po pomoc",
        paragraphs: [
          "Bardzo ciemny mocz, w kolorze herbaty lub coli, ból dużo silniejszy, niż można się spodziewać, albo nagła duża słabość mogą oznaczać rozpad mięśni. To rzadkie, ale groźne. Jedź od razu na pogotowie, nawet gdy objawy przyszły dopiero po kilku dniach.",
        ],
      },
      {
        heading: "Umów wizytę",
        paragraphs: [
          "Gdy ból trwa ponad tydzień, jest ostry i stały albo miejsce mocno puchnie.",
        ],
      },
    ],
    sources: [
      { label: "CDC: objawy rozpadu mięśni (rabdomiolizy)", url: "https://www.cdc.gov/niosh/rhabdo/signs-symptoms/index.html" },
      { label: "Cleveland Clinic: bolesność mięśni po treningu", url: "https://my.clevelandclinic.org/health/diseases/delayed-onset-muscle-soreness" },
      { label: "Dupuy i in., 2018: sposoby regeneracji, metaanaliza 99 badań", url: "https://pubmed.ncbi.nlm.nih.gov/29755363/" },
      { label: "Yu i in., 2026: dlaczego drugi trening boli mniej, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/43016582/" },
      { label: "Cheung i in., 2003: bolesność mięśni i co z nią robić, przegląd", url: "https://pubmed.ncbi.nlm.nih.gov/12617692/" },
    ],
  },
  {
    id: "sleep",
    group: "recovery",
    picture: "M20 14.5A8.5 8.5 0 119.5 4 7 7 0 0020 14.5z",
    title: "Sen a siła",
    lead: "Jedna gorsza noc niewiele zmienia. Kilka krótkich nocy z rzędu już tak.",
    sections: [
      {
        heading: "Ile spać",
        paragraphs: [
          "Dorośli potrzebują co najmniej 7 godzin na dobę. Mówią o tym wspólne zalecenia lekarzy zajmujących się snem.",
        ],
      },
      {
        heading: "Co robi krótki sen",
        paragraphs: [
          "Jedna nieprzespana noc miała w badaniach mały wpływ na siłę. Po kilku krótkich nocach z rzędu słabiej szły ćwiczenia na wiele mięśni naraz, jak przysiad.",
          "W analizie 69 prac sen krótszy niż 6 godzin obniżał wyniki średnio o około 7%, licząc razem różne rodzaje wysiłku, nie tylko siłownię.",
        ],
      },
      {
        heading: "Trening po złej nocy",
        paragraphs: [
          "Jeśli możesz, idź wcześniej w ciągu dnia, bo z każdą godziną bez snu wynik trochę spada. Zrób mniej serii i nie sprawdzaj wtedy największego ciężaru.",
        ],
      },
      {
        heading: "Co poprawić najpierw",
        paragraphs: [
          "Wstawaj o stałej porze, także w weekend. Potem przesuń zasypianie o 15 minut wcześniej i zostaw telefon poza łóżkiem. To rady z praktyki.",
        ],
      },
      {
        heading: "Kiedy do lekarza",
        paragraphs: [
          "Gdy mimo dość długiego snu ciągle czujesz senność, głośno chrapiesz albo od tygodni nie możesz spać.",
        ],
      },
    ],
    sources: [
      { label: "American Academy of Sleep Medicine: co najmniej 7 godzin snu dla dorosłych", url: "https://aasm.org/seven-or-more-hours-of-sleep-per-night-a-health-necessity-for-adults/" },
      { label: "Craven i in., 2022: krótki sen a wyniki w sporcie, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/35708888/" },
      { label: "Knowles i in., 2018: za mało snu a siła mięśni, przegląd 17 badań", url: "https://pubmed.ncbi.nlm.nih.gov/29422383/" },
    ],
  },
  {
    id: "running",
    group: "recovery",
    picture: "M3 8v8a2 2 0 002 2h14a2 2 0 002-2c0-2.4-2-3-4.4-3.7C14.2 11.6 13 9.6 12 7L9.5 9C7.5 10.2 5 10 3 8zM3 14.8h18M13.5 10.5l-1.5 1",
    title: "Bieganie i siłownia razem",
    lead: "Można łączyć jedno z drugim. Wystarczy dobrze ułożyć tydzień.",
    sections: [
      {
        heading: "Czy bieganie zabiera mięśnie",
        paragraphs: [
          "W analizie 43 badań dodanie treningu wytrzymałości nie zmniejszyło przyrostu siły ani mięśni. Trochę słabiej rosła tylko siła wybuchowa, ważna np. w skokach.",
        ],
      },
      {
        heading: "Ten sam dzień",
        paragraphs: [
          "Gdy siła jest ważniejsza, zacznij od ciężarów. W części badań dawało to większą siłę nóg, choć nowszy przegląd nie potwierdził tego wyraźnie.",
          "Jeśli możesz, zostaw co najmniej 3 godziny między jednym a drugim.",
        ],
      },
      {
        heading: "Jak ułożyć tydzień",
        paragraphs: [
          "Długi lub szybki bieg daj w inny dzień niż ciężkie nogi, najlepiej nie tuż przed nim. Przykład: poniedziałek góra, wtorek bieg, czwartek nogi, sobota długi spokojny bieg.",
        ],
      },
      {
        heading: "Ile biegać",
        paragraphs: [
          "Starsza analiza pokazała, że im więcej i dłużej ktoś biega, tym wolniej rosną siła i mięśnie. Granicy w kilometrach badania nie podają. Dokładaj po trochu i patrz, czy wyniki na siłowni nie spadają.",
        ],
      },
    ],
    sources: [
      { label: "Schumann i in., 2022: siła i wytrzymałość razem, metaanaliza 43 badań", url: "https://pubmed.ncbi.nlm.nih.gov/34757594/" },
      { label: "Eddens i in., 2018: kolejność na jednym treningu, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/28917030/" },
      { label: "Held i in., 2026: łączenie siły i wytrzymałości, przegląd przeglądów", url: "https://pubmed.ncbi.nlm.nih.gov/41762427/" },
      { label: "Wilson i in., 2012: siła i wytrzymałość razem, metaanaliza 21 badań", url: "https://pubmed.ncbi.nlm.nih.gov/22002517/" },
    ],
  },
  {
    id: "meals",
    group: "food",
    picture: "M7 3v18M4 3v5a3 3 0 006 0V3M17 21v-7M17 14c-2 0-3-2-3-5s1.5-6 3-6z",
    title: "Co zjeść przed treningiem i po nim",
    lead: "Liczy się cały dzień, a nie pół godziny po ostatniej serii.",
    sections: [
      {
        heading: "Przed treningiem",
        paragraphs: [
          "Zjedz zwykły posiłek 1 do 3 godzin wcześniej, np. ryż z kurczakiem albo kanapki z jajkiem. Gdy masz mniej czasu, wystarczy banan lub jogurt. To rada z praktyki: chodzi o to, żeby głód ani pełny brzuch nie przeszkadzały.",
        ],
      },
      {
        heading: "Po treningu",
        paragraphs: [
          "Zjedz normalny posiłek z białkiem, gdy będzie Ci wygodnie. W analizie badań białko tuż po treningu nie dawało więcej siły ani mięśni, gdy ktoś jadł go dość w ciągu dnia.",
        ],
      },
      {
        heading: "A węglowodany?",
        paragraphs: [
          "Przy zwykłym treningu siłowym dodatkowe węglowodany przeważnie nie zmieniały wyniku. Pomagały głównie po dłuższym czasie bez jedzenia albo przy ponad 10 seriach na jedną grupę mięśni.",
        ],
      },
      {
        heading: "Trening na czczo",
        paragraphs: [
          "W czterech małych badaniach siła i mięśnie rosły podobnie na czczo i po jedzeniu. Jeśli kręci Ci się w głowie, zjedz coś wcześniej.",
        ],
      },
      {
        heading: "Kiedy zapytać lekarza",
        paragraphs: [
          "Przy cukrzycy i lekach obniżających cukier pory posiłków i treningu ustal z lekarzem.",
        ],
      },
    ],
    sources: [
      { label: "Schoenfeld i in., 2013: pora jedzenia białka, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/24299050/" },
      { label: "Henselmans i in., 2022: węglowodany a trening siłowy, przegląd 49 badań", url: "https://pubmed.ncbi.nlm.nih.gov/35215506/" },
      { label: "Vieira i in., 2025: trening siłowy na czczo, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/41316673/" },
    ],
  },
  {
    id: "creatine",
    group: "food",
    picture: "M8 3h8v3H8zM7 6h10a2 2 0 012 2v11a2 2 0 01-2 2H7a2 2 0 01-2-2V8a2 2 0 012-2zM5 11h14M5 16h14",
    title: "Kreatyna: czy warto",
    lead: "Pomaga trochę, jest dobrze zbadana i nie jest konieczna.",
    sections: [
      {
        heading: "Co daje",
        paragraphs: [
          "W analizie 12 badań osoby, które brały kreatynę i trenowały, zyskały średnio o 1,1 kg więcej masy beztłuszczowej niż osoby tylko trenujące. Większa była też siła, choć badano głównie mężczyzn, a u kobiet wynik nie był pewny.",
        ],
      },
      {
        heading: "Ile brać",
        paragraphs: [
          "Przegląd ekspertów podaje 3 do 5 g dziennie. Większe dawki na start nie są potrzebne.",
        ],
      },
      {
        heading: "Waga może wzrosnąć",
        paragraphs: [
          "Przy dużych dawkach na start waga często rośnie o 1 do 3 kg. To głównie woda, nie tłuszcz.",
        ],
      },
      {
        heading: "Najpierw zapytaj lekarza",
        paragraphs: [
          "Zrób to, jeśli masz chorobę nerek, jedną nerkę, cukrzycę lub nadciśnienie, bierzesz leki wpływające na nerki albo często ibuprofen czy naproksen, jesteś w ciąży, karmisz piersią lub nie masz 18 lat.",
          "U zdrowych osób zalecane dawki nie uszkadzały nerek. Przed badaniem krwi powiedz lekarzowi, że bierzesz kreatynę, bo może lekko podnieść wynik kreatyniny.",
        ],
      },
      {
        heading: "Bez niej też urośniesz",
        paragraphs: [
          "Najwięcej daje regularny trening, jedzenie i sen. Kreatyna to dodatek.",
        ],
      },
    ],
    sources: [
      { label: "Desai i in., 2024: kreatyna a masa ciała, metaanaliza 12 badań", url: "https://pubmed.ncbi.nlm.nih.gov/39074168/" },
      { label: "Wang i in., 2024: kreatyna a siła, metaanaliza 23 badań", url: "https://pubmed.ncbi.nlm.nih.gov/39519498/" },
      { label: "Antonio i in., 2021: pytania i mity o kreatynie, przegląd ekspertów", url: "https://pubmed.ncbi.nlm.nih.gov/33557850/" },
      { label: "Scripps: czy kreatyna jest bezpieczna dla nerek", url: "https://www.scripps.org/news_items/8225-is-creatine-safe-for-your-kidneys" },
      { label: "Naeini i in., 2025: kreatyna a praca nerek, metaanaliza", url: "https://pubmed.ncbi.nlm.nih.gov/41199218/" },
    ],
  },
];

/** Read articles are kept on the device. */
export const articleReadKey = (id: string): string => `articleRead:${id}`;

/** The article Start proposes: the first one not read yet, none when all are read. */
export const nextArticle = (isRead: (id: string) => boolean): Article | null => ARTICLES.find((a) => !isRead(a.id)) ?? null;

/** Which article Start showed last and since when ("YYYY-MM-DD"), kept on the device. */
export const ARTICLE_SHOWN_KEY = "articleShown";
export interface ShownArticle {
  id: string;
  since: string;
}
export function parseShownArticle(raw: string | null): ShownArticle | null {
  const [id, since] = (raw ?? "").split("|");
  return id && since ? { id, since } : null;
}

/** Whole days since 1 January 1970, which was a Thursday. */
const dayNumber = (day: string): number => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/**
 * Reading never competes with training (ADR 152): only after today's workout, the day after one, or once this week has
 * as many training days as the active plan (`weekDays`, null without a plan). `workouts` are those that count as training.
 */
export function timeToRead(workouts: readonly { status: string; workoutDate: string }[], weekDays: number | null, now: Date = new Date(), timeZone?: string): boolean {
  if (workouts.some((w) => w.status === "DRAFT")) return false;
  const today = dayNumber(localDayString(now, timeZone));
  const trained = new Set(workouts.filter((w) => w.status === "COMPLETED").map((w) => dayNumber(localDayString(new Date(w.workoutDate), timeZone))));
  if (trained.has(today) || trained.has(today - 1)) return true;
  const monday = today - ((today + 3) % 7);
  return !!weekDays && [...trained].filter((d) => d >= monday && d <= today).length >= weekDays;
}

/** The article on Start: the shown one until it is read, then a new one, at most one a week (ADR 152). */
export function startArticle(isRead: (id: string) => boolean, shown: ShownArticle | null, today: string): Article | null {
  if (shown && !isRead(shown.id)) {
    const same = ARTICLES.find((a) => a.id === shown.id);
    if (same) return same;
  }
  return shown && dayNumber(today) - dayNumber(shown.since) < 7 ? null : nextArticle(isRead);
}

/** Reading time at 180 words a minute, at least one minute. */
export function readMinutes(article: Article): number {
  const text = [article.lead, ...article.sections.flatMap((s) => [s.heading, ...s.paragraphs])].join(" ");
  return Math.max(1, Math.round(text.split(/\s+/).length / 180));
}
