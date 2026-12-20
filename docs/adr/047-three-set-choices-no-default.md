---
paths: [frontend/src/utils/readySet.ts, mobile/src/domain/readySet.ts, shared/parity/readySet.json, frontend/src/features/workouts/components/workout-detail/SetChoiceRow.tsx, mobile/src/features/workouts/SetChoiceRow.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-047 – Exercise Card: Three Equal Choices Before a Set, No Default

Supersedes points 1 and 2 of [ADR 041](041-ready-set-replaces-chips-and-hint.md) (the ready set row and its values); points 3 (machine dialog) and 4 ("Ostatnio" / "Rekord" in the menu) stay. ADR 020 still decides *when* the assistant has a proposal.

## Context

Owner feedback after ADR 041: the app must not put more weight or an extra set in front of the user by default. The user chooses: the same as last time, the suggestion, or their own numbers; it must stay intuitive and simple, with editing afterwards. The owner picked the variant "always three buttons".

## Decision

1. **Choice row.** While a set is still to be logged (fewer logged sets than planned, one more when the assistant asks for an extra set) the card shows equal buttons in one row: "Jak ostatnio" (values in small text under it, e.g. "60 × 8"), "Sugerowane" (values under it) and "Wpisz sam". Nothing is pre-selected and nothing is the default.
2. **Actions.** "Jak ostatnio" and "Sugerowane" save the set with those values in one tap (the save path of the old tick). "Wpisz sam" opens the set editor with an empty weight and the reps from last time (0 × 1 when nothing is known). A saved set is edited like any set.
3. **Values** (`setChoices`, both clients, `shared/parity/readySet.json`): "Jak ostatnio" is the converted weight after the machine dialog (first set only, ADR 041 point 3); else the last set of the item, the same-numbered set of the previous session, or the stats. "Sugerowane" is the assistant's proposal, and only when the progression assistant is on, has a proposal and it differs from "Jak ostatnio"; otherwise the row has two buttons. With no known values only "Wpisz sam" is shown, full width.
4. **No explanation line.** The one-line "why" and its machine variant are gone; the button values are the information.
5. **Past the planned sets** the "+ Dodaj serię" button stays as before (it saves the last values, or opens the editor when nothing is known).

## Alternative considered

- Keep the ready row and only turn the proposal off by default: still a pre-filled default and a ✓ that saves without a choice.
- Chips next to a ready row (ADR 020/041 history): two ways to do one thing.

## Consequences

- The user always sees what each tap saves and is never nudged to a heavier set; the assistant's extra-set advice is no longer announced by a text, the extra set only appears as another choice row.
- "Dodatkowa seria" no longer has its own explanation.
- **Guardrail:** `shared/parity/readySet.json` run by both parity suites; `WorkoutItemCard.test.tsx` and `machineUi.test.tsx` in both clients.

<!-- PL -->

# ADR-047 – Karta ćwiczenia: trzy równe wybory przed serią, bez domyślnego

Zastępuje punkty 1 i 2 [ADR 041](041-ready-set-replaces-chips-and-hint.md) (wiersz gotowej serii i jego wartości); punkty 3 (okno maszyny) i 4 („Ostatnio” / „Rekord” w menu) zostają. ADR 020 dalej rozstrzyga *kiedy* asystent ma propozycję.

## Kontekst

Uwaga właściciela po ADR 041: aplikacja nie ma domyślnie podsuwać większego ciężaru ani dodatkowej serii. Użytkownik wybiera: tak samo jak ostatnio, propozycję albo własne liczby; ma być intuicyjnie i prosto, z możliwością edycji potem. Właściciel wybrał wariant „zawsze trzy przyciski”.

## Decyzja

1. **Wiersz wyboru.** Dopóki seria jest do zapisania (zapisanych jest mniej niż planowanych, o jedną więcej, gdy asystent prosi o dodatkową) karta pokazuje równe przyciski w jednym rzędzie: „Jak ostatnio” (wartości małym tekstem pod spodem, np. „60 × 8”), „Sugerowane” (wartości pod spodem) i „Wpisz sam”. Nic nie jest zaznaczone i nic nie jest domyślne.
2. **Akcje.** „Jak ostatnio” i „Sugerowane” zapisują serię z tymi wartościami jednym dotknięciem (ścieżką zapisu dawnego ✓). „Wpisz sam” otwiera edytor serii z pustym ciężarem i powtórzeniami z ostatniego razu (0 × 1, gdy nic nie wiadomo). Zapisaną serię edytuje się jak każdą.
3. **Wartości** (`setChoices`, oba klienty, `shared/parity/readySet.json`): „Jak ostatnio” to przeliczony ciężar po oknie maszyny (tylko pierwsza seria, ADR 041 pkt 3); inaczej ostatnia seria pozycji, seria o tym samym numerze z poprzedniej sesji albo statystyki. „Sugerowane” to propozycja asystenta, tylko gdy asystent progresji jest włączony, ma propozycję i różni się od „Jak ostatnio”; inaczej w wierszu są dwa przyciski. Bez znanych wartości jest tylko „Wpisz sam”, na całą szerokość.
4. **Bez linii wyjaśnienia.** Jednolinijkowe „dlaczego” i jego wariant maszynowy zniknęły; informacją są wartości na przyciskach.
5. **Po zaplanowanych seriach** przycisk „+ Dodaj serię” zostaje jak dotąd (zapisuje ostatnie wartości albo otwiera edytor, gdy nic nie wiadomo).

## Rozważona alternatywa

- Zostawić gotową serię i tylko wyłączyć propozycję domyślnie: dalej wstępnie wypełniona wartość i ✓ zapisujące bez wyboru.
- Chipy obok gotowej serii (historia ADR 020/041): dwa sposoby na to samo.

## Konsekwencje

- Użytkownik zawsze widzi, co zapisze każde dotknięcie, i nie jest popychany do cięższej serii; porada o dodatkowej serii nie jest już ogłaszana tekstem, dodatkowa seria to po prostu kolejny wiersz wyboru.
- „Dodatkowa seria” nie ma już własnego wyjaśnienia.
- **Zabezpieczenie:** `shared/parity/readySet.json` uruchamiany przez oba zestawy parytetu; `WorkoutItemCard.test.tsx` i `machineUi.test.tsx` w obu klientach.
