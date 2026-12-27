# Progression suggestions: research note (#125)

Status: decided. ADR 011 chose double progression; ADR 020 changed the rule after the evidence review at the end.

## What is settled (from #125)

- Where: when adding a set there are two one-tap options, "jak ostatnio" (e.g. 60 kg × 10) and "sugerowane" (e.g. 62.5 kg × 8).
- Weight step: depends on the exercise and the equipment (barbell, dumbbells, machine stack); linked to #126 (gyms).
- Worse result than last time: suggest staying on the same weight; never lower it automatically.

## What the data has today

| Data | Where | Use for suggestions |
|---|---|---|
| Sets: `weight` (Decimal 6,2), `repetitions`, `setNumber` | `WorkoutSet` | the only performance signal |
| Previous session of the exercise | `previousSets` (both clients, parity fixture) | "jak ostatnio" already exists as the draft default (`draftDefaults`) |
| Estimated 1RM, Epley `w × (1 + r/30)` | `strengthMetrics` (both clients, parity fixture) | basis for a percentage method |
| Plan items: exercise and order only | `WorkoutPlanItem` | no target reps or sets |
| Exercise: name, muscle groups | `Exercise` | no equipment type, no weight step |
| Effort (RIR/RPE), warm-up flag | — | not recorded |

So today there is no target rep range, no equipment type and no effort rating. Every method below needs at least one new piece of data.

## Methods

### A. Double progression (rep range)

Each exercise has a range, e.g. 8–12. While the reps of the working sets are inside the range, keep the weight and add reps. When every working set reaches the top of the range, add one weight step and go back to the bottom.

- Example: last time 60 kg × 12, 12, 11 → "jak ostatnio" 60 × 12; "sugerowane" 60 × 12 (not all sets at 12). Next time 60 × 12, 12, 12 → "sugerowane" 62.5 × 8.
- Needs: a rep range. Simplest is one default (8–12) in user settings, with an optional range per exercise or per plan item later. A plan-item range means new columns on `WorkoutPlanItem`, with the sync trigger, pull and push, and the local schema in `mobile/src/db/`.
- Pros: easy to explain, deterministic, works offline, one pure function per client with a parity fixture. Standard advice for hypertrophy and beginners.
- Cons: blind to effort, so a grinding 12 counts the same as an easy 12. Warm-up sets count as working sets unless marked.

### B. Effort-based (RIR / RPE)

After a set the user rates how many reps were left in reserve (RIR 0–4). If RIR stays ≥ 2 at the target reps, add weight; at 0, keep or lower.

- Needs: a new nullable column `WorkoutSet.rir` (additive migration, sync trigger, `GET /api/sync/pull`, the `set.add` / `set.update` push operations, the local schema, the API and OpenAPI docs) and one more input per set in both clients.
- Pros: the most accurate; adapts to bad days.
- Cons: extra tap on every set, which many users skip; subjective; the biggest change (schema, sync, UI in both clients).

### C. Estimated-1RM percentage

Take the best e1RM of the last session (already computed) and suggest the weight that gives the target reps: `w = e1RM / (1 + target/30)`, rounded down to the weight step.

- Example: last best 60 × 10 → e1RM 80 → target 8 → 80 / 1.267 = 63.2 → 62.5 kg × 8.
- Needs: target reps (same question as A) and the weight step; no new per-set input.
- Pros: uses existing code and data; handles changes of rep target.
- Cons: Epley is unreliable above ~10–12 reps and for machines and isolation work; it can suggest jumps that feel random; harder to explain than A.

## Comparison

| | A. Double progression | B. RIR | C. e1RM % |
|---|---|---|---|
| New data | rep range (setting, later per exercise) | `rir` per set + range | target reps |
| Schema / sync change | none at first (setting), later plan items | yes (WorkoutSet) | none at first |
| Extra input per set | none | one | none |
| Explainable in one line | yes | yes | partly |
| Offline, parity fixture | yes | yes | yes |

## Recommendation

Start with **A, double progression**, with one default range in the settings (8–12) and the weight step from the equipment (2.5 kg until #126 adds equipment). The rules for both clients:

1. Use the sets of the previous session of the exercise (`previousSets`).
2. If every set reached the top of the range: next weight step, reps = bottom of the range.
3. Otherwise the same weight, with reps of the previous set + 1 (capped at the top of the range).
4. If the previous session was worse than the one before (fewer total reps at the same weight): the same weight and reps as last time (settled rule).

Keep B as a later, optional addition: a RIR field can refine A without replacing it. Use C only as a fallback when there is no previous session at the current target, e.g. after the range changes.

## Questions for the owner before the ADR

1. Default rep range: one global 8–12, or chosen by the user in the settings?
2. Should plan items get their own range (and sets), or is that a later issue?
3. Which sets count: all sets, or should the user be able to mark warm-ups?
4. Weight step until #126 is done: 2.5 kg for everything, or 1 kg / 2 kg for dumbbells?
5. Bodyweight exercises (pull-ups, dips): add reps only, no weight step?



## Evidence review (2026-12-13): when to add and when to hold

The rule in use is [ADR 020](../adr/020-progression-assistant-only-when-more.md). It replaces the rule recommended above, which suggested one more rep after almost every session. Abstracts were read on PubMed; for the ACSM 2026 stand also parts of the open full text.

| Source | What it found | What we take from it |
|---|---|---|
| [ACSM 2009](https://doi.org/10.1249/MSS.0b013e3181915670), position stand | Raise the load 2–10% once the current load can be done for one to two reps over the target | The top of the range has to be beaten or repeated before more weight; a step that is too big for the load waits |
| [ACSM 2026](https://doi.org/10.1249/MSS.0000000000003897), overview of 137 reviews | Strength: 2–3 sets per exercise, loads ≥80% 1RM. Hypertrophy: ≥10 weekly sets. Training to failure did not consistently matter. Continued overload is needed only for continued long-term progress | 10 weekly sets as the mark; holding the level is a valid state, so silence is fine |
| [Pelland 2026](https://doi.org/10.1007/s40279-025-02344-w), 67 studies | More weekly sets, more growth and strength, with diminishing returns, much steeper for strength; counting indirect sets as half fitted best | Secondary muscles count as half a set; sets are added one at a time |
| [Per-session volume 2026](https://doi.org/10.1007/s40279-026-02590-6), meta-regressions | Diminishing returns within a session too | A limit on sets per exercise |
| [Plotkin 2022](https://doi.org/10.7717/peerj.14142), 43 trained people, 8 weeks | Adding reps and adding load gave similar results | One more rep is a full alternative to more weight |
| [Robinson 2024](https://doi.org/10.1007/s40279-024-02069-2), meta-regressions | Closer to failure: more growth, no clear effect on strength; exploratory, effort was estimated | Not used: the app does not record effort |
| [Spiering 2021](https://doi.org/10.1519/JSC.0000000000003964), narrative review | Younger people kept strength and size for up to 32 weeks on one weekly session and one set per exercise, if the load stayed the same | Holding the level costs little; never lower the weight |
| [Coleman 2024](https://doi.org/10.7717/peerj.16777), 39 people, 9 weeks | A week off in the middle did not help growth and slightly hurt strength | No automatic deload advice |

### Our own assumptions

No study gives these numbers; they are cautious product choices and can be changed in the fixture:

- two sessions running at the top of the range (one session if every set goes above it);
- total reps within ±1 count as the same result (one small [bench press study](https://doi.org/10.1519/JSC.0000000000005325) with elastic bands saw an error of up to 1.4 reps between tests);
- two level sessions before one more rep, three before one more set;
- at most four working sets per exercise;
- no advice after a break of more than 28 days;
- the Epley estimate decides whether the step fits: after it, the bottom of the range must still be within reach. For 8–12 this allows steps up to about 10%.

### Limits

The evidence is group averages, mostly young healthy adults over a few weeks or months. The app does not know effort, sleep, pain or technique. Warm-up sets are not marked, so they count towards weekly sets. This is a hint, not medical or coaching advice.

## Second review (2026-12-27): when the data is clear enough

The rules in use are now in [ADR 114](../adr/114-suggestions-only-when-clear.md). The sources below were read as abstracts or search summaries, not in full.

| Source | What it found | What we take from it |
|---|---|---|
| [Mitter 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9070879) | The number of reps at a given weight varies by about one between tests | ±1 rep is the same result; one weaker session is not a trend |
| [1RM reliability review](https://pubmed.ncbi.nlm.nih.gov/32681399/) | A repeated 1RM test differs by a median of 4.2% | A drop under 5% is noise; the base for the margin of a ratio |
| [Prediction formulas](https://www.unm.edu/~rrobergs/478RMStrengthPrediction.pdf) | 1RM formulas get worse above 10 reps | No rep goal from a formula above 10 reps |
| [Chaves 2024](https://pubmed.ncbi.nlm.nih.gov/38286426/), with Plotkin 2022 | Adding load and adding reps gave similar gains | Weight and reps are equal ways forward; the user may switch either off |
| [Hickmott 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8762534) | Autoregulated and fixed plans gave broadly similar strength and size | A simple rule is enough; no complex model |
| [Halperin 2022](https://pubmed.ncbi.nlm.nih.gov/34542869/) | People misjudge the reps left by about one, more in long sets | Effort is not asked for |
| [Bosquet 2013](https://pubmed.ncbi.nlm.nih.gov/23529287/) and [Halonen 2024](https://pubmed.ncbi.nlm.nih.gov/39364857/) | Strength holds for about four weeks without training, then falls; after ten weeks off it returned in about five | Lighter only after more than 28 days, and the usual rules lead back |
| [NASM on the 2-for-2 rule](https://www.nasm.org/resource-center/blog/training/progressive-overload-explained-programming-progress-for-every-client) (practice, not a study) | Two extra reps in two sessions running, then more weight | The default pace waits for two sessions |

Assumptions without a study: four level sessions before trying more weight, 10% lighter after a break, the pace "Częściej", six sessions to learn a range, the 60% limit for a warm-up set, and the constants of the margin (6% swing per pair, 20% limit).

### Simulation

A made-up lifter trained 40 sessions, 300 times, with random day-to-day form. The number is the strength reached as a share of what was possible. It checks that the rules do no harm; it is not evidence about people.

| Case | Old rules | Tylko pewne | Częściej |
|---|---|---|---|
| Beginner, barbell | 89% | 89% | 95% |
| Intermediate, barbell | 95% | 95% | 96% |
| Machine with a 5 kg stack | 84% | 87% | 85% |
| Light dumbbells | 97% | 97% | 98% |
| No progress possible | 97% | 98% | 98% |

"Częściej" costs more missed sets: 12% against almost none for the beginner. The real ratio of two machines lay inside the shown margin in 89–99% of the runs, with a margin of ±12% after one pair and ±3% after twelve.

---

<!-- PL -->

# Sugestie progresu: notatka z researchu (#125)

Status: zdecydowane. ADR 011 wybrał podwójną progresję; ADR 020 zmienił regułę po przeglądzie badań na końcu.

## Co jest ustalone (z #125)

- Gdzie: przy dodawaniu serii są dwie opcje do wyboru jednym dotknięciem, „jak ostatnio” (np. 60 kg × 10) i „sugerowane” (np. 62,5 kg × 8).
- Krok ciężaru: zależy od ćwiczenia i sprzętu (sztanga, hantle, stos maszyny); łączy się z #126 (siłownie).
- Gorszy wynik niż ostatnio: sugestia to zostać na tym samym ciężarze; nigdy nie obniżać go automatycznie.

## Co jest dziś w danych

| Dane | Gdzie | Przydatność do sugestii |
|---|---|---|
| Serie: `weight` (Decimal 6,2), `repetitions`, `setNumber` | `WorkoutSet` | jedyny sygnał wyniku |
| Poprzednia sesja ćwiczenia | `previousSets` (oba klienci, fixture parytetu) | „jak ostatnio” już istnieje jako domyślne wartości serii (`draftDefaults`) |
| Szacowane 1RM, wzór Epleya `w × (1 + r/30)` | `strengthMetrics` (oba klienci, fixture parytetu) | podstawa metody procentowej |
| Pozycje planu: tylko ćwiczenie i kolejność | `WorkoutPlanItem` | brak docelowych powtórzeń i serii |
| Ćwiczenie: nazwa, partie mięśni | `Exercise` | brak rodzaju sprzętu i kroku ciężaru |
| Wysiłek (RIR/RPE), oznaczenie rozgrzewki | — | nie są zapisywane |

Dziś nie ma więc docelowego zakresu powtórzeń, rodzaju sprzętu ani oceny wysiłku. Każda metoda poniżej wymaga co najmniej jednej nowej danej.

## Metody

### A. Podwójna progresja (zakres powtórzeń)

Każde ćwiczenie ma zakres, np. 8–12. Dopóki powtórzenia serii roboczych mieszczą się w zakresie, ciężar zostaje, a powtórzeń przybywa. Gdy każda seria robocza dojdzie do górnej granicy, dodajemy jeden krok ciężaru i wracamy do dolnej granicy.

- Przykład: ostatnio 60 kg × 12, 12, 11 → „jak ostatnio” 60 × 12; „sugerowane” 60 × 12 (nie wszystkie serie po 12). Następnym razem 60 × 12, 12, 12 → „sugerowane” 62,5 × 8.
- Wymaga: zakresu powtórzeń. Najprościej jeden domyślny (8–12) w ustawieniach użytkownika, a później opcjonalny zakres dla ćwiczenia albo pozycji planu. Zakres w pozycji planu to nowe kolumny w `WorkoutPlanItem` z wyzwalaczem synchronizacji, pull i push oraz schematem lokalnym w `mobile/src/db/`.
- Zalety: łatwa do wyjaśnienia, deterministyczna, działa offline, jedna czysta funkcja w każdym kliencie z fixture'em parytetu. Standardowa rada dla hipertrofii i początkujących.
- Wady: nie widzi wysiłku, więc wymęczone 12 liczy się tak samo jak lekkie 12. Serie rozgrzewkowe liczą się jako robocze, dopóki nie da się ich oznaczyć.

### B. Według wysiłku (RIR / RPE)

Po serii użytkownik ocenia, ile powtórzeń zostało w zapasie (RIR 0–4). Jeśli przy docelowych powtórzeniach RIR zostaje ≥ 2, dodajemy ciężar; przy 0 zostawiamy albo obniżamy.

- Wymaga: nowej kolumny `WorkoutSet.rir` dopuszczającej null (migracja addytywna, wyzwalacz synchronizacji, `GET /api/sync/pull`, operacje push `set.add` / `set.update`, schemat lokalny, dokumentacja API i OpenAPI) oraz jednego pola więcej przy każdej serii w obu klientach.
- Zalety: najdokładniejsza; dopasowuje się do słabszych dni.
- Wady: dodatkowe dotknięcie przy każdej serii, które wielu pomija; subiektywna; największa zmiana (schemat, synchronizacja, UI w obu klientach).

### C. Procent szacowanego 1RM

Bierzemy najlepsze e1RM z ostatniej sesji (już liczone) i proponujemy ciężar dający docelowe powtórzenia: `w = e1RM / (1 + cel/30)`, zaokrąglony w dół do kroku ciężaru.

- Przykład: ostatnio najlepiej 60 × 10 → e1RM 80 → cel 8 → 80 / 1,267 = 63,2 → 62,5 kg × 8.
- Wymaga: docelowych powtórzeń (to samo pytanie co w A) i kroku ciężaru; bez nowego pola przy serii.
- Zalety: korzysta z istniejącego kodu i danych; radzi sobie ze zmianą celu powtórzeń.
- Wady: wzór Epleya jest niepewny powyżej ~10–12 powtórzeń oraz dla maszyn i ćwiczeń izolowanych; może proponować skoki, które wydają się przypadkowe; trudniejsza do wyjaśnienia niż A.

## Porównanie

| | A. Podwójna progresja | B. RIR | C. % e1RM |
|---|---|---|---|
| Nowe dane | zakres powtórzeń (ustawienie, później dla ćwiczenia) | `rir` przy serii + zakres | docelowe powtórzenia |
| Zmiana schematu / synchronizacji | na początek brak (ustawienie), później pozycje planu | tak (WorkoutSet) | na początek brak |
| Dodatkowe pole przy serii | brak | jedno | brak |
| Da się wyjaśnić jednym zdaniem | tak | tak | częściowo |
| Offline, fixture parytetu | tak | tak | tak |

## Rekomendacja

Zacząć od **A, podwójnej progresji**, z jednym domyślnym zakresem w ustawieniach (8–12) i krokiem ciężaru wynikającym ze sprzętu (2,5 kg, dopóki #126 nie doda sprzętu). Reguły dla obu klientów:

1. Bierzemy serie z poprzedniej sesji ćwiczenia (`previousSets`).
2. Jeśli każda seria doszła do górnej granicy: następny krok ciężaru, powtórzenia = dolna granica.
3. W przeciwnym razie ten sam ciężar, a powtórzenia z poprzedniej serii + 1 (najwyżej górna granica).
4. Jeśli poprzednia sesja była gorsza od wcześniejszej (mniej powtórzeń łącznie przy tym samym ciężarze): ten sam ciężar i powtórzenia co ostatnio (reguła ustalona).

B zostawić jako późniejszy, opcjonalny dodatek: pole RIR może doprecyzować A, nie zastępując jej. C stosować tylko awaryjnie, gdy nie ma poprzedniej sesji przy obecnym celu, np. po zmianie zakresu.

## Pytania do właściciela przed ADR-em

1. Domyślny zakres powtórzeń: jeden globalny 8–12 czy wybierany przez użytkownika w ustawieniach?
2. Czy pozycje planu mają dostać własny zakres (i liczbę serii), czy to osobne, późniejsze issue?
3. Które serie się liczą: wszystkie, czy użytkownik ma móc oznaczyć rozgrzewkę?
4. Krok ciężaru do czasu #126: 2,5 kg dla wszystkiego czy 1 kg / 2 kg dla hantli?
5. Ćwiczenia z masą ciała (podciąganie, dipy): tylko więcej powtórzeń, bez kroku ciężaru?

## Przegląd badań (2026-12-13): kiedy dołożyć, a kiedy trzymać poziom

Obowiązująca reguła jest w [ADR 020](../adr/020-progression-assistant-only-when-more.md). Zastępuje regułę zalecaną wyżej, która podpowiadała jedno powtórzenie więcej po prawie każdym treningu. Streszczenia przeczytano w PubMed, a przy stanowisku ACSM 2026 także fragmenty otwartego pełnego tekstu.

| Źródło | Co ustalono | Co z tego bierzemy |
|---|---|---|
| [ACSM 2009](https://doi.org/10.1249/MSS.0b013e3181915670), stanowisko | Zwiększ ciężar o 2–10%, gdy obecnym da się zrobić jedno–dwa powtórzenia ponad cel | Górę zakresu trzeba przekroczyć albo powtórzyć, zanim dojdzie ciężar; za duży krok czeka |
| [ACSM 2026](https://doi.org/10.1249/MSS.0000000000003897), przegląd 137 przeglądów | Siła: 2–3 serie na ćwiczenie, ciężar ≥80% 1RM. Masa: ≥10 serii w tygodniu. Trening do upadku nie miał stałego wpływu. Dalsze dokładanie jest potrzebne tylko do dalszego, długiego progresu | 10 serii w tygodniu jako próg; trzymanie poziomu to poprawny stan, więc cisza jest w porządku |
| [Pelland 2026](https://doi.org/10.1007/s40279-025-02344-w), 67 badań | Więcej serii w tygodniu to większa masa i siła, ale z malejącym zyskiem, dużo szybciej malejącym dla siły; najlepiej pasowało liczenie serii pośrednich jako połowy | Partie poboczne liczą się jako pół serii; serie dokładamy po jednej |
| [Objętość w sesji 2026](https://doi.org/10.1007/s40279-026-02590-6), metaregresje | Malejący zysk także w obrębie jednego treningu | Limit serii na ćwiczenie |
| [Plotkin 2022](https://doi.org/10.7717/peerj.14142), 43 osoby trenujące, 8 tygodni | Dokładanie powtórzeń i dokładanie ciężaru dały podobne wyniki | Jedno powtórzenie więcej jest pełnoprawną alternatywą dla ciężaru |
| [Robinson 2024](https://doi.org/10.1007/s40279-024-02069-2), metaregresje | Bliżej upadku: większa masa, bez wyraźnego wpływu na siłę; analiza eksploracyjna, wysiłek szacowany | Nie używamy: aplikacja nie zapisuje wysiłku |
| [Spiering 2021](https://doi.org/10.1519/JSC.0000000000003964), przegląd narracyjny | Młodsze osoby utrzymywały siłę i masę do 32 tygodni przy jednym treningu w tygodniu i jednej serii na ćwiczenie, jeśli ciężar się nie zmieniał | Trzymanie poziomu mało kosztuje; nigdy nie obniżamy ciężaru |
| [Coleman 2024](https://doi.org/10.7717/peerj.16777), 39 osób, 9 tygodni | Tydzień przerwy w środku nie pomógł masie i lekko zaszkodził sile | Bez automatycznego zalecania lżejszego tygodnia |

### Nasze własne założenia

Żadne badanie nie podaje tych liczb; to ostrożne decyzje produktowe i można je zmienić w fixture:

- dwa treningi z rzędu na górze zakresu (jeden, jeśli każda seria ją przekroczy);
- suma powtórzeń różna o ±1 to ten sam wynik (jedno małe [badanie wyciskania](https://doi.org/10.1519/JSC.0000000000005325) z gumami pokazało błąd do 1,4 powtórzenia między testami);
- dwa równe treningi przed dołożeniem powtórzenia, trzy przed dołożeniem serii;
- najwyżej cztery serie robocze na ćwiczenie;
- brak podpowiedzi po przerwie dłuższej niż 28 dni;
- o tym, czy krok pasuje, decyduje wzór Epleya: po dołożeniu dół zakresu musi być nadal osiągalny. Dla 8–12 oznacza to kroki do około 10%.

### Ograniczenia

Badania opisują średnie dla grup, głównie młodych zdrowych dorosłych, przez kilka tygodni lub miesięcy. Aplikacja nie zna wysiłku, snu, bólu ani techniki. Serie rozgrzewkowe nie są oznaczone, więc liczą się do serii w tygodniu. To wskazówka, a nie porada medyczna ani trenerska.

## Drugi przegląd (2026-12-27): kiedy dane są wystarczająco jasne

Obowiązujące reguły są teraz w [ADR 114](../adr/114-suggestions-only-when-clear.md). Źródła poniżej czytano w streszczeniach albo opisach z wyszukiwarki, nie w całości.

| Źródło | Co ustalono | Co z tego bierzemy |
|---|---|---|
| [Mitter 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC9070879) | Liczba powtórzeń przy danym ciężarze waha się między testami o około jedno | ±1 powtórzenie to ten sam wynik; jeden słabszy trening to nie trend |
| [Przegląd powtarzalności 1RM](https://pubmed.ncbi.nlm.nih.gov/32681399/) | Powtórzony test 1RM różni się średnio (mediana) o 4,2% | Spadek poniżej 5% to szum; podstawa marginesu przełożenia |
| [Wzory na 1RM](https://www.unm.edu/~rrobergs/478RMStrengthPrediction.pdf) | Powyżej 10 powtórzeń wzory są gorsze | Powyżej 10 powtórzeń wzór nie wyznacza celu |
| [Chaves 2024](https://pubmed.ncbi.nlm.nih.gov/38286426/), razem z Plotkin 2022 | Dokładanie ciężaru i powtórzeń dało podobny efekt | Obie drogi są równe; użytkownik może każdą wyłączyć |
| [Hickmott 2022](https://pmc.ncbi.nlm.nih.gov/articles/PMC8762534) | Plany dopasowywane na bieżąco i stałe dały zbliżoną siłę i masę | Wystarczy prosta reguła, bez złożonego modelu |
| [Halperin 2022](https://pubmed.ncbi.nlm.nih.gov/34542869/) | Ludzie mylą się o około jedno co do powtórzeń w zapasie, w długich seriach bardziej | Nie pytamy o wysiłek |
| [Bosquet 2013](https://pubmed.ncbi.nlm.nih.gov/23529287/) i [Halonen 2024](https://pubmed.ncbi.nlm.nih.gov/39364857/) | Siła trzyma się około czterech tygodni bez treningu, potem spada; po dziesięciu tygodniach przerwy wróciła w około pięć | Lżej dopiero po ponad 28 dniach, a z powrotem prowadzą zwykłe reguły |
| [NASM o regule 2 na 2](https://www.nasm.org/resource-center/blog/training/progressive-overload-explained-programming-progress-for-every-client) (praktyka, nie badanie) | Dwa dodatkowe powtórzenia w dwóch treningach z rzędu, potem większy ciężar | Domyślne tempo czeka na dwa treningi |

Założenia bez badań: cztery równe treningi przed próbą większego ciężaru, 10% lżej po przerwie, tempo „Częściej”, sześć treningów do poznania zakresu, granica 60% dla serii rozgrzewkowej oraz stałe marginesu (wahanie 6% na parę, limit 20%).

### Symulacja

Wymyślona osoba trenowała 40 razy, w 300 powtórzeniach, z losową formą dnia. Liczba to osiągnięta siła jako część możliwej. To sprawdza, czy reguły nie szkodzą; nie jest dowodem o ludziach.

| Przypadek | Stare reguły | Tylko pewne | Częściej |
|---|---|---|---|
| Początkujący, sztanga | 89% | 89% | 95% |
| Średnio zaawansowany, sztanga | 95% | 95% | 96% |
| Maszyna ze stosem co 5 kg | 84% | 87% | 85% |
| Lekkie hantle | 97% | 97% | 98% |
| Progres niemożliwy | 97% | 98% | 98% |

„Częściej” kosztuje więcej nieudanych serii: 12% wobec prawie zera u początkującego. Prawdziwe przełożenie dwóch maszyn mieściło się w pokazanym marginesie w 89–99% przebiegów, przy marginesie ±12% po jednej parze i ±3% po dwunastu.
