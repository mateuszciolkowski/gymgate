# Gym machines and ratio between them — design

Date: 2026-12-16 · Issue: #304 (points 2–5) · Size: project (migration, sync, both clients)

## Intent

The same "machine" gives a different resistance in different places: another gym, the narrow and the wide cable gate of one gym, the owner's home cable station. Today history, records, "Ostatnio" and progression suggestions put it all in one bag, so "50 kg" means nothing. A user who always trains in one place must see no change and no extra step. A user who changes machines gets asked once, gets help to find the weight, and over time gets one comparable progress line across all machines and gyms.

## Goals, non-goals, anti-goals

- Goal: a user can name their own machines inside a gym ("Brama wąska", "Brama szeroka", "Atlas") and pick one for an exercise in a workout ("Zmień maszynę"); the picker shows the machine name and its gym.
- Goal: the app learns the ratio between machines from the user's history, robust to one weaker day, and shows how sure it is.
- Goal: one progress line in the exercise's Trend, converted to the user's usual machine.
- Goal: help with the weight on a machine the user has no recent history on.
- Goal: an exercise screen "Maszyny" with the per-machine picture (sessions, last, best, ratio and its certainty).
- Non-goal (v1): a manually typed ratio (other than "same as usual"), excluding single workouts from the ratio, machines shared between users, converting records ("Osiągnięcia" stay as today).
- Anti-goal: any new step for a user who trains in one place.
- Anti-goal: a ratio from one bad session pushing a wrong weight; a confident-looking number from no data.
- Anti-goal: old workouts, installed app builds or other users changing behaviour.

## Decided by the owner (conversation 2026-12-16)

- Machines are the user's own, named by them, per gym. Until a user adds one, a gym has one invisible standard machine.
- The menu option is "Zmień maszynę", per exercise in this workout. The choice list shows name and gym.
- The ratio is learned automatically, per machine; one weak day must not spoil it.
- Statistics show one converted progress line, independent of gym and machine; the line may refine itself as samples come in.
- Per-machine information lives in the Exercises section, inside each exercise, as another screen.
- Everything is per user.
- A button "Takie samo przełożenie jak zwykle": the user says the machine here is the same as usual, and its results join the usual history at once (factor 1.0, no learning). All copy must sound simple and intuitive.

## Approaches

1. **Chosen: A — ratio computed on the device from history, only the machine choice is stored.** New table of the user's machines plus `WorkoutItem.gymMachineId`. Ratios, statuses and converted series are pure functions in both clients with a shared parity fixture, like the progression assistant (ADR 020). Changing the default gym or adding sessions recomputes everything; nothing to migrate or keep in step. Cost: the same algorithm twice (guarded by the fixture), computed on each view (cheap: one exercise's history).
2. B — ratio computed and stored by the backend, rebuilt with `ExerciseUserStats`. One implementation, but a stored, synced value per user×exercise×machine that goes stale offline in the app, new pull entity, and the app would show a different ratio than its own local history until it syncs.
3. C — no ratio, only separate histories and a "different machine" warning (original #304 text). Simplest, but the owner wants one progress line; rejected.

## The setup of a set

Every logged exercise happened on a **setup** = (gym, machine):

- gym = the machine's gym when `gymMachineId` is set, else the workout's `gymId`; a workout without a gym counts as the user's default gym, or, with no default gym, as the gym with the most workouts (most old history has no gym; a user who trains in one place must end up with one setup). *(Builder's call.)*
- machine = `gymMachineId` or "standard".
- Only exercises with `equipment` ∈ {MACHINE, PLATE_LOADED, CABLE} have setups. Free weight, bodyweight and unset equipment always form one setup: no prompts, no conversion, nothing changes.

The standard machine of a gym is a different physical machine for each exercise (leg extension vs cable). A named machine is one physical machine used by many exercises (a cable gate).

## Ratio algorithm (`machineRatio`, both clients)

Per exercise, from COMPLETED workouts only:

0. **"Same as usual" items** (`usualRatio = true`) are left out when choosing the reference and then count as the reference setup everywhere (factor 1.0, `sure`).

1. **Reference setup** (factor 1.0): the setup with the most sessions of this exercise in the last 90 days; none in 90 days → the most sessions overall; ties → the most recent. The reference follows what the user does now, so the line is "converted to the usual machine". When the owner names "Brama wąska" at home and stops using "standard", the reference moves to the gate and the old standard history becomes one more setup, converted by the samples from the weeks around the switch. A move of the reference rescales the whole line once (accepted: the line may refine itself). *(Builder's call, after review: a fixed (default gym, standard) reference froze the factor 3 weeks after naming machines.)*
2. **Session value**: best Epley estimate (`estimate1RM`, already shared) over the session's sets.
3. **Sample** for a session on a non-reference setup: `level / value`, where `level` is the median session value on the reference setup within ±21 days of that session. No reference session in the window → no sample. Values of 0 give no sample.
4. **Factor** = median of samples. With 3+ samples, samples more than 25 % from the median are dropped and the median is taken again.
5. **Status**:
   - `unknown`: 0 samples;
   - `rough`: 1–2 samples, or 3+ whose kept samples spread more than ±10 % around the factor;
   - `sure`: 3+ kept samples within ±10 %.
6. **Prior for a named machine**: when an exercise has no sample on named machine M but other exercises have a factor on M, the median of those factors is used with status `rough`. (Their references may be different physical machines, so it is never `sure`.)

Why it holds:
- a weaker day is one sample of many: the median ignores it and the 25 % rule drops a clearly broken one;
- the first session on a new machine, where the weight is still being found, usually understates the value, so its sample overstates the factor; the weight suggested there next time (`reference weight / factor`) comes out lower, the safe direction; the median of 3 corrects it, and the status stays `rough` until then;
- the reference level is taken around the same time, so progress over months does not leak into the ratio;
- a permanent move to another gym still gets samples from the sessions right after the move (within 21 days of the last reference session), then the factor stays as it was.

Known limits (written down, not solved): Epley across very different rep ranges is approximate; a machine with friction or a heavy carriage behaves as ratio + offset, the model only has the ratio; sessions on the standard machine before machines existed may have been on any gate.

## What the user sees in a workout

- **Machine chip** under the exercise name, only for machine-type exercises and only when the gym has named machines or the setup differs from the reference: "Brama szeroka · Dom". Tapping it opens the picker. Users who train in one place never see it.
- **"⋯" → "Zmień maszynę"** (machine-type exercises): bottom sheet listing "Standardowa · <gym>", then the user's machines of the workout's gym ("<name> · <gym>"), then "+ Dodaj maszynę" (name field inline, saved for that gym). A workout without a gym lists machines of the default gym.
- **Default machine of a new item**: the machine of the last session of this exercise at this gym, read from history when the item is created and **stored** on the item (every create path in both clients: adding an exercise, starting from a plan, swapping). So a choice made once sticks. Items created by old app builds arrive without it and count as standard; the user can fix one with "Zmień maszynę" in workout editing. *(Builder's call.)*
- **"Zmieniłeś maszynę?" after an unusual weight** (owner's idea, 2026-12-16): after a set is saved on a machine-type exercise whose current setup has a session in the last 28 days, the app compares the set's estimated 1RM with the best of the last session on that setup:
  - more than 30 % heavier: asks right after that set (a jump that big is not progress);
  - more than 30 % lighter: asks only after the second saved set, when still no set of the item reaches 70 % (one light set is usually a warm-up);
  - a bottom sheet "Ciężar mocno inny niż ostatnio. Zmieniłeś maszynę?" with "Nie, ta sama", the user's machines of this gym and "Standardowa" (the one whose factor would explain the weight best goes first, marked "pasuje"), and "+ Dodaj maszynę". Picking one moves the whole item (all its sets) to that machine;
  - asked at most once per item; "Nie, ta sama" or closing the sheet is remembered on the device for that item.
  - Constants (30 %, 70 %, second set, 28 days) are in the parity fixture.
- **The chip, the hint and the Maszyny tab** appear only when the exercise has sessions on 2+ setups or the current item is on a non-reference setup, so a one-place user never sees them.
- **"Ostatnio" and pre-filled sets** (`previousSets`) and the **progression assistant** read only sessions on the same setup. Mixing converted weights into ADR 020's "two sessions at the top of the range" rule would turn rounding noise into false "worse session" verdicts, so conversion is not used there.
- **"Takie samo przełożenie jak zwykle"**: a button in the hint below and in the "Zmień maszynę" sheet. It sets `usualRatio` on the item; a new item of this exercise at this gym and machine inherits it from the last session there (like the machine). In the sheet the current choice shows a tick; tapping it again turns it off.
- **Hint when the setup has no own session in the last 28 days** but another setup has history:
  - `sure`: "Na tej maszynie to ok. 72 kg — tyle co Twoje 40 kg na Brama wąska · Dom." with a button "Wpisz 72 kg" filling the weight of the first set, rounded down to the weight step;
  - `rough`: "Ta maszyna ma inne przełożenie. Spróbuj ok. 65–75 kg i dobierz." (range ±10 %);
  - `unknown`: "Ta maszyna może mieć inne przełożenie niż zwykle. Zacznij lżej i dobierz ciężar." with buttons "Takie samo jak zwykle" and "Inne — dobiorę".
  - In the workout the word "przelicznik" and numbers like "1,8×" are not used; they live on the Maszyny screen.

## Exercise screen "Maszyny"

A new tab next to Osiągnięcia / Trend / Historia / Wersje in both clients, only for machine-type exercises with sessions on 2+ setups:

- one card per setup: "<machine> · <gym>", status badge ("Przełożenie znane" / "wstępne" / "jeszcze nieznane"; "jak zwykle" for usual-ratio), "≈ 1,8× względem <reference>", number of sessions, last session (sets), best estimated 1RM there;
- a one-line equivalence on each non-reference card: "40 kg na <reference> ≈ 22 kg tutaj";
- a short explanation at the bottom how the ratio is learned ("z 3 treningów, liczy się środkowa wartość").

**Trend**: points of non-reference setups are multiplied by their factor (weight, 1RM, volume). Points with status `unknown` are left out and a note says "N treningów na maszynach bez przelicznika — patrz Maszyny". Osiągnięcia and server records stay as today.

## Managing machines

Machines are added from the picker. Rename and delete: in the picker (long press / edit icon in the PWA). Delete asks for confirmation: "Treningi na tej maszynie wrócą do standardowej." (the link becomes null).

## Backend and sync

- `GymMachine` (`gym_machines`): `id` (client-made allowed, idempotent create like gyms), `userId`, `gymId` (cascade on gym delete), `name` (1–40 chars), timestamps. Only the owner reads or writes it; the gym must be visible to the user.
- `WorkoutItem.usualRatio Boolean @default(false)`: "same ratio as usual" for this session.
- `WorkoutItem.gymMachineId?`, `onDelete: SetNull`. Validation: the machine belongs to the user; otherwise the item is saved without it (no training lost, like `gymId`).
- REST: `GET/POST /api/gym-machines`, `PATCH/DELETE /api/gym-machines/:id`; `gymMachineId` and `usualRatio` optional on POST `/api/workouts/:id/exercises` and PATCH `/api/workouts/items/:id`. A partial update without the field leaves it unchanged.
- Sync: trigger on `gym_machines` scoped by `userId`; `workout_items` trigger already covers the new column; pull entity `gymMachine`; push ops `gymMachine.create|update|delete`; optional `gymMachineId` and `usualRatio` on `item.add` and `item.update` (LWW on `updatedAt`, as notes). Old builds never send it and never clear it.
- App: local table and column (migration 0008), one full snapshot after the update (as for gyms).
- PWA: IndexedDB store refreshed with gyms; offline create via the queue with client ids.
- Migration only adds; the backup-guard hook backs up the shared database first.

## Checks

- Parity fixture `shared/parity/machineRatio.json`: setup key (null gym = default, equipment filter), reference choice, window, median, outlier drop, statuses, prior, conversion of a series, hint kind and range.
- Parity fixtures `previousSets.json` and `progression.json` gain same-setup cases.
- Backend integration: machine visibility between two users, item with a foreign machine, delete sets null, partial update keeps the field.
- Sync protocol: create a machine offline and use it in an item in the same push.
- Both clients: picker, chip visibility rules, hint, Maszyny tab, Trend conversion.

## Rollout

1. PR 1: backend (migration, REST, sync, docs). Merging to `dev` runs the migration on the shared database: backup first.
2. PR 2: domain module + fixtures in both clients.
3. PR 3: workout UI and Maszyny tab in both clients.

## Left to the builder

Internal module names, exact layout of the chip, sheet and cards within the existing design system, copy polish within the meaning above. An ADR records approach A, the setup rule (null gym = default gym), the algorithm constants (±21 days, 25 %, ±10 %, 3 samples) and same-setup-only progression.
