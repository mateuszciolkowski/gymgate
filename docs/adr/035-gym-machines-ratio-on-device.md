---
paths: [frontend/src/utils/machineRatio.ts, mobile/src/domain/machineRatio.ts, shared/parity/machineRatio.json, frontend/src/utils/gymMachines.ts, mobile/src/db/repositories/gymMachines.ts, backend/src/modules/gym-machine/**, shared/parity/previousSets.json, shared/parity/progression.json]
owner: @mateuszciolkowski
status: accepted
date: 2026-12-16
---

# ADR-035 – Gym Machines: the Ratio Between Machines Is Computed on the Device; Only the Machine Choice Is Stored

## Context

Owner request on #304 (2026-12-16): the same machine gives a different resistance in another gym, on the narrow or wide cable gate, or on the home cable station. History, "Ostatnio" and progression put it all in one bag, so "50 kg" means nothing. A user who trains in one place must see no change; a user who changes machines must be asked once, helped to find the weight, and get one comparable progress line. Design: `docs/superpowers/specs/2026-12-16-gym-machines-ratio-design.md`.

## Decision

1. **Approach A.** The backend stores only the user's machines (`GymMachine`, per gym, named by the user) and the choice on each exercise (`WorkoutItem.gymMachineId`, `usualRatio`). Ratios, statuses, converted series and hints are pure functions in both clients (`machineRatio`), computed from COMPLETED workouts on each view, with the parity fixture `shared/parity/machineRatio.json`.
2. **Setup** = (gym, machine). Gym = the machine's gym, else the workout's gym; a workout without a gym counts as the default gym, or, with no default gym, as the gym with the most workouts. Machine = `gymMachineId` or "standard"; a deleted or unknown machine id counts as the standard machine of the workout's gym. Only `MACHINE`, `PLATE_LOADED` and `CABLE` exercises have setups; everything else is one setup and nothing changes.
3. **Reference setup** (factor 1.0) = the setup with the most sessions in the last 90 days (`REFERENCE_RECENT_DAYS`), else the most overall, ties the most recent. Items with `usualRatio` count as the reference setup (factor 1.0). The reference has status `reference`; a setup used only as "same as usual" has status `usual`.
4. **Factor** = median of samples `reference level / session value` (session value = best Epley 1RM; level = median reference session within ±21 days, `RATIO_WINDOW_DAYS`). With 3+ samples (`SURE_SAMPLES`) those more than 25 % off the median (`OUTLIER_SHARE`) are dropped. Status: `unknown` (0 samples), `rough` (fewer than 3 kept samples, or kept samples spread over ±10 %, `SURE_SPREAD`), `sure`. A named machine with no sample for this exercise takes the median factor of other exercises on it, always `rough`; hints in a workout take these priors only from exercises of that workout, the Maszyny tab from every exercise that used the machine.
5. **Unusual weight prompt** ("Zmieniłeś maszynę?"): the setup has a session in the last 28 days (`OWN_HISTORY_DAYS`) and a set is 1.3× heavier (`JUMP_HEAVIER`) or, after the second set, 0.7× lighter (`JUMP_LIGHTER`); the machine whose factor explains the weight within 15 % (`MATCH_SHARE`) is marked "pasuje".
6. **Hint** on a setup without its own session in 28 days: `sure` gives a weight (reference weight / factor, floored to the weight step), `rough` a ±10 % range (`ROUGH_RANGE`), `unknown` (no factor or no reference weight) asks "Takie samo jak zwykle" or "Inne — dobiorę". No hint (null) when the current setup is the reference or "same as usual", or when no other setup has sessions.
7. **Same setup only.** "Ostatnio", pre-filled sets, drafts and the progression assistant read only sessions on the same setup; a new setup starts with no history and no fallback to statistics, except that a `sure` hint pre-fills its weight. Only Trend (and the Maszyny tab) use conversion; points with status `unknown` are left out and counted in a note. Records stay as they were.

## Alternative considered

- B – ratio computed and stored by the backend with `ExerciseUserStats`: one implementation, but a synced stored value per user × exercise × machine that goes stale offline, a new pull entity, and the app would disagree with its own local history until it syncs.
- C – no ratio, separate histories and a "different machine" warning only: simplest, but the owner wants one progress line.
- Converting weights inside progression: rounding noise would turn into false "worse session" verdicts.
- A fixed (default gym, standard) reference: froze the factor three weeks after the user named machines; a reference that follows recent use does not.

## Consequences

- The algorithm exists twice (TypeScript in each client); the fixture keeps them equal. Changing a constant means changing the fixture first.
- Progression is now per setup: it narrows the sessions read by [ADR 020](020-progression-assistant-only-when-more.md) and [ADR 027](027-progression-rest-days-and-extra-set-switch.md) to the same setup. Their rules (two sessions at the top of the range, 10 days of rest, extra set switch) are unchanged and apply inside one setup; they are not superseded.
- A moved reference rescales the converted Trend once; the line may refine itself as samples come in.
- Additive migration only (`gym_machines`, two columns on `workout_items`); old builds never send or clear the new fields.
- **Guardrail:** `shared/parity/machineRatio.json` (setup key, reference, window, median, outliers, statuses, prior, conversion, hints, prompt) and the `previousSets`/`progression` same-setup cases, run by both client suites; backend `gymMachine.itest.ts`.

<!-- PL -->

# ADR-035 – Maszyny na siłowni: przełożenie między maszynami liczone na urządzeniu, zapisywany tylko wybór maszyny

## Kontekst

Prośba właściciela do #304 (2026-12-16): ta sama maszyna daje inny opór w innej siłowni, na wąskiej albo szerokiej bramie wyciągu czy na domowym wyciągu. Historia, „Ostatnio” i progres wrzucają to do jednego worka, więc „50 kg” nic nie znaczy. Kto trenuje w jednym miejscu, nie może zobaczyć zmiany; kto zmienia maszyny, ma być raz zapytany, dostać pomoc w doborze ciężaru i jedną porównywalną linię progresu. Projekt: `docs/superpowers/specs/2026-12-16-gym-machines-ratio-design.md`.

## Decyzja

1. **Podejście A.** Backend zapisuje tylko maszyny użytkownika (`GymMachine`, per siłownia, nazwane przez niego) i wybór przy ćwiczeniu (`WorkoutItem.gymMachineId`, `usualRatio`). Przełożenia, statusy, przeliczone serie i podpowiedzi to czyste funkcje w obu klientach (`machineRatio`), liczone z ZAKOŃCZONYCH treningów przy każdym widoku, z fixture parytetu `shared/parity/machineRatio.json`.
2. **Ustawienie** = (siłownia, maszyna). Siłownia = siłownia maszyny, inaczej siłownia treningu; trening bez siłowni liczy się do siłowni domyślnej, a bez domyślnej do siłowni z największą liczbą treningów. Maszyna = `gymMachineId` albo „standardowa”; usunięte albo nieznane id maszyny liczy się jako standardowa maszyna siłowni treningu. Ustawienia mają tylko ćwiczenia `MACHINE`, `PLATE_LOADED` i `CABLE`; reszta to jedno ustawienie i nic się nie zmienia.
3. **Ustawienie odniesienia** (współczynnik 1,0) = ustawienie z największą liczbą sesji w ostatnich 90 dniach (`REFERENCE_RECENT_DAYS`), inaczej z największą łącznie, remis rozstrzyga najnowsze. Ćwiczenia z `usualRatio` liczą się jako ustawienie odniesienia (1,0). Odniesienie ma status `reference`; ustawienie użyte tylko jako „takie samo jak zwykle” ma status `usual`.
4. **Współczynnik** = mediana próbek `reference level / session value` (wartość sesji = najlepsze 1RM wg Epleya; poziom = mediana sesji odniesienia w ±21 dni, `RATIO_WINDOW_DAYS`). Przy 3+ próbkach (`SURE_SAMPLES`) odrzuca się te oddalone od mediany o ponad 25 % (`OUTLIER_SHARE`). Status: `unknown` (0 próbek), `rough` (mniej niż 3 zachowane próbki albo rozrzut zachowanych próbek ponad ±10 %, `SURE_SPREAD`), `sure`. Nazwana maszyna bez próbki dla tego ćwiczenia bierze medianę współczynników innych ćwiczeń na niej, zawsze `rough`; podpowiedzi w treningu biorą te priory tylko z ćwiczeń tego treningu, karta Maszyny ze wszystkich ćwiczeń, które używały maszyny.
5. **Pytanie o nietypowy ciężar** („Zmieniłeś maszynę?”): ustawienie ma sesję z ostatnich 28 dni (`OWN_HISTORY_DAYS`), a seria jest 1,3× cięższa (`JUMP_HEAVIER`) albo, po drugiej serii, 0,7× lżejsza (`JUMP_LIGHTER`); maszyna, której współczynnik tłumaczy ciężar z dokładnością 15 % (`MATCH_SHARE`), jest oznaczona „pasuje”.
6. **Podpowiedź** na ustawieniu bez własnej sesji w 28 dni: `sure` daje ciężar (ciężar odniesienia / współczynnik, w dół do kroku ciężaru), `rough` zakres ±10 % (`ROUGH_RANGE`), `unknown` (brak współczynnika albo ciężaru odniesienia) pyta „Takie samo jak zwykle” albo „Inne — dobiorę”. Brak podpowiedzi (null), gdy bieżące ustawienie jest odniesieniem albo „takie samo jak zwykle” lub gdy żadne inne ustawienie nie ma sesji.
7. **Tylko to samo ustawienie.** „Ostatnio”, wstępnie wypełnione serie, szkice i asystent progresu czytają tylko sesje na tym samym ustawieniu; nowe ustawienie startuje bez historii i bez powrotu do statystyk, poza tym, że podpowiedź `sure` wstępnie wpisuje swój ciężar. Przeliczenie działa tylko w Trendzie (i na karcie Maszyny); punkty ze statusem `unknown` są pomijane i policzone w notatce. Rekordy bez zmian.

## Rozważona alternatywa

- B – przełożenie liczone i zapisywane przez backend razem z `ExerciseUserStats`: jedna implementacja, ale zapisana, synchronizowana wartość na użytkownika × ćwiczenie × maszynę, która starzeje się offline, nowa encja w pull, a aplikacja rozjeżdżałaby się z własną historią do czasu synchronizacji.
- C – bez przełożenia, tylko osobne historie i ostrzeżenie „inna maszyna”: najprościej, ale właściciel chce jednej linii progresu.
- Przeliczanie ciężarów w progresji: szum zaokrągleń dawałby fałszywe „gorszy trening”.
- Stałe odniesienie (siłownia domyślna, standardowa): zamrażało współczynnik trzy tygodnie po nazwaniu maszyn; odniesienie podążające za ostatnim użyciem nie.

## Konsekwencje

- Algorytm istnieje dwa razy (TypeScript w każdym kliencie); fixture je zrównuje. Zmiana stałej zaczyna się od zmiany fixture.
- Progres jest teraz per ustawienie: zawęża sesje czytane przez [ADR 020](020-progression-assistant-only-when-more.md) i [ADR 027](027-progression-rest-days-and-extra-set-switch.md) do tego samego ustawienia. Ich reguły (dwie sesje na górze zakresu, 10 dni przerwy, przełącznik dodatkowej serii) się nie zmieniają i działają w obrębie jednego ustawienia; nie są zastąpione.
- Przesunięcie odniesienia raz przeskaluje przeliczony Trend; linia może się doprecyzowywać wraz z próbkami.
- Tylko migracja addytywna (`gym_machines`, dwie kolumny w `workout_items`); stare wersje nie wysyłają ani nie kasują nowych pól.
- **Zabezpieczenie:** `shared/parity/machineRatio.json` (klucz ustawienia, odniesienie, okno, mediana, odrzucanie, statusy, prior, przeliczenie, podpowiedzi, pytanie) oraz przypadki „to samo ustawienie” w `previousSets` i `progression`, uruchamiane przez oba klienty; backend `gymMachine.itest.ts`.
