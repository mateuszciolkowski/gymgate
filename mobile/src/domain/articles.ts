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

export interface Article {
  id: string;
  title: string;
  lead: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
  sources: ArticleSource[];
}

export const ARTICLES: Article[] = [
  {
    id: "plan",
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
