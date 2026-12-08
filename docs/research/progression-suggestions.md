# Progression suggestions: research note (#125)

Status: research, no decision yet. The owner picks a rule; the choice becomes an ADR and an implementation issue.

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

---

<!-- PL -->

# Sugestie progresu: notatka z researchu (#125)

Status: research, bez decyzji. Właściciel wybiera regułę; wybór staje się ADR-em i issue implementacyjnym.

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
