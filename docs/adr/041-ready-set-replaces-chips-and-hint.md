---
paths: [frontend/src/utils/readySet.ts, mobile/src/domain/readySet.ts, shared/parity/readySet.json, frontend/src/features/workouts/components/workout-detail/ReadySetRow.tsx, frontend/src/features/workouts/components/workout-detail/MachineDialog.tsx, mobile/src/features/workouts/ReadySetRow.tsx, mobile/src/features/workouts/MachineDialog.tsx]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-19
---

# ADR-041 – Exercise Card: a Ready Set Replaces the Chips and the Inline Machine Hint

Points 1 and 2 partly superseded by [ADR 047](047-three-set-choices-no-default.md).

Partly supersedes [ADR 020](020-progression-assistant-only-when-more.md) (the "Jak ostatnio" / "Sugerowane" chips and the advice box) and [ADR 035](035-gym-machines-ratio-on-device.md) (the inline weight hint box). Their rules about *when* the assistant speaks and *how* the hint is computed stand.

## Context

Owner decision for #333, approved on the real PWA screen. The expanded exercise card carried "Ostatnio" / "Rekord" lines, an advice box, two chips and an inline machine hint box above the sets: a lot of text for a screen used between sets with a phone in one hand.

## Decision

1. **Ready set.** The card shows the next set as a dashed "gotowa seria" row under the logged sets: the set number, weight × reps and a tick that saves exactly those values in one tap; the numbers open the editor with them; "+ Inna seria" opens the editor with the same values. It shows while the logged sets are fewer than the planned ones (one more when the assistant asks for an extra set) and updates after every set. With no known values there is no row, only "+ Dodaj serię".
2. **Values** (`readySet`, both clients, `shared/parity/readySet.json`): a converted weight after the machine dialog (first set only); else the assistant's suggestion (ADR 020 still holds: it differs from last time only when the assistant wants more); else the last values (last set of the item, the same-numbered set of the previous session, the stats). One muted line says why, only when the values differ from the same-numbered set of the previous session. Progression off: last values, never a reason.
3. **Machine dialog.** An exercise with a weight hint asks once per item, right after it is added, "Inna maszyna niż ostatnio": convert, "jak zwykle" (sets `usualRatio`), or "Dobiorę sam" (also what closing the dialog means; then the first set has no ready row and the editor opens with the reps and an empty weight). The answer is a device-only value per item id: undoing a delete keeps it, removing and re-adding the exercise asks again. No backend, sync or database change.
4. **"Ostatnio" and "Rekord"** moved to the top of the "⋯" menu as a non-clickable block.

## Alternative considered

- Keep the chips next to the ready row: two ways to do one thing, and more text.
- Keep the inline hint box: it competes with the ready row and could not be answered once.
- Store the machine answer on the server: a UI choice of one device, not data; it would need a migration.

## Consequences

- The card has less text and one obvious action per set; the explanation is one line.
- The editor no longer opens by itself on a newly added exercise; the ready row or "+ Dodaj serię" is the entry.
- **Guardrail:** `shared/parity/readySet.json` run by both parity suites; `WorkoutItemCard.test.tsx` and `machineUi.test.tsx` in both clients.

<!-- PL -->

# ADR-041 – Karta ćwiczenia: gotowa seria zamiast chipów i wbudowanej podpowiedzi maszyny

Punkty 1 i 2 częściowo zastąpione przez [ADR 047](047-three-set-choices-no-default.md).

Częściowo zastępuje [ADR 020](020-progression-assistant-only-when-more.md) (chipy „Jak ostatnio” / „Sugerowane” i ramkę z poradą) oraz [ADR 035](035-gym-machines-ratio-on-device.md) (wbudowaną ramkę z podpowiedzią ciężaru). Ich zasady *kiedy* asystent się odzywa i *jak* liczy się podpowiedź zostają.

## Kontekst

Decyzja właściciela do #333, zatwierdzona na prawdziwym ekranie PWA. Rozwinięta karta ćwiczenia miała nad seriami linie „Ostatnio” / „Rekord”, ramkę z poradą, dwa chipy i wbudowaną ramkę podpowiedzi maszyny: dużo tekstu na ekranie używanym między seriami, z telefonem w jednej ręce.

## Decyzja

1. **Gotowa seria.** Karta pokazuje następną serię jako wiersz z przerywaną ramką pod zapisanymi seriami: numer serii, ciężar × powtórzenia i ✓, który zapisuje dokładnie te wartości jednym dotknięciem; liczby otwierają edytor z nimi; „+ Inna seria” otwiera edytor z tymi samymi wartościami. Widać ją, dopóki zapisanych serii jest mniej niż planowanych (o jedną więcej, gdy asystent prosi o dodatkową) i odświeża się po każdej serii. Bez znanych wartości nie ma wiersza, jest tylko „+ Dodaj serię”.
2. **Wartości** (`readySet`, oba klienty, `shared/parity/readySet.json`): przeliczony ciężar po oknie maszyny (tylko pierwsza seria); inaczej propozycja asystenta (ADR 020 dalej obowiązuje: różni się od ostatniego razu tylko wtedy, gdy asystent chce więcej); inaczej ostatnie wartości (ostatnia seria pozycji, seria o tym samym numerze z poprzedniej sesji, statystyki). Jedna przyciszona linia mówi dlaczego, tylko gdy wartości różnią się od serii o tym samym numerze z poprzedniej sesji. Progresja wyłączona: ostatnie wartości, nigdy powód.
3. **Okno maszyny.** Ćwiczenie z podpowiedzią ciężaru pyta raz na pozycję, zaraz po dodaniu, „Inna maszyna niż ostatnio”: przelicz, „jak zwykle” (ustawia `usualRatio`) albo „Dobiorę sam” (tak samo liczy się zamknięcie okna; wtedy pierwsza seria nie ma gotowego wiersza, a edytor otwiera się z powtórzeniami i pustym ciężarem). Odpowiedź to wartość tylko na urządzeniu, per id pozycji: cofnięcie usunięcia ją zachowuje, usunięcie i ponowne dodanie ćwiczenia pyta znowu. Bez zmian w backendzie, synchronizacji i bazie.
4. **„Ostatnio” i „Rekord”** przeszły na górę menu „⋯” jako blok bez klikania.

## Rozważona alternatywa

- Zostawić chipy obok gotowej serii: dwa sposoby na to samo i więcej tekstu.
- Zostawić wbudowaną ramkę podpowiedzi: konkuruje z gotową serią i nie dało się na nią odpowiedzieć raz.
- Zapisywać odpowiedź o maszynie na serwerze: to wybór interfejsu jednego urządzenia, nie dane; wymagałoby migracji.

## Konsekwencje

- Karta ma mniej tekstu i jedną oczywistą akcję na serię; wyjaśnienie to jedna linia.
- Edytor nie otwiera się już sam przy świeżo dodanym ćwiczeniu; wejściem jest gotowa seria albo „+ Dodaj serię”.
- **Zabezpieczenie:** `shared/parity/readySet.json` uruchamiany przez oba zestawy parytetu; `WorkoutItemCard.test.tsx` i `machineUi.test.tsx` w obu klientach.
