---
paths: [frontend/src/features/workouts/components/workout-detail/SetEditor.tsx, frontend/src/utils/setValidation.ts, frontend/src/utils/readySet.ts, mobile/src/features/workouts/SetEditor.tsx, mobile/src/domain/validation.ts, mobile/src/domain/readySet.ts, shared/parity/setValidation.json, shared/parity/readySet.json]
owner: "@mateuszciolkowski"
status: accepted
date: 2026-12-23
---

# ADR-091 – An Empty Weight Is Asked For, Not Saved as 0 kg

Supersedes in part: [ADR 087](087-own-set-starts-from-last-values.md) (point 2: with nothing known the editor opens at 0 × 1).

## Context

On an exercise without history a tap on "Zapisz serię" saved 0 kg × 1 without a word. "Jak ostatnio" then offered 0 kg × 1. The owner asked for the weight to be required.

## Decision

1. With nothing known the weight field opens empty, with "–" in it.
2. "Zapisz serię" with an empty weight saves nothing, says "Wpisz ciężar. Jeśli bez obciążenia, wpisz 0" and moves to the field. This also holds after "Dobiorę sam" and when a saved set is edited.
3. A typed 0 is saved. The added load of a bodyweight exercise may stay empty and counts as 0.

## Alternative considered

Refusing 0 kg: some machines are used without plates, and own exercises may have no equipment set.

## Consequences

- One more thing to type in the first set of a new exercise.
- **Guardrail:** fixtures `setValidation.json` (`emptyWeight`) and `readySet.json` (`editor`); `SetEditor.test.tsx` in both clients.

<!-- PL -->

# ADR-091 – Pusty ciężar trzeba wpisać, nie zapisuje się jako 0 kg

Częściowo zastępuje: [ADR 087](087-own-set-starts-from-last-values.md) (punkt 2: gdy nic nie wiadomo, edytor otwiera się na 0 × 1).

## Kontekst

W ćwiczeniu bez historii stuknięcie „Zapisz serię” zapisywało bez słowa 0 kg × 1. Potem „Jak ostatnio” proponowało 0 kg × 1. Właściciel poprosił, żeby ciężar był wymagany.

## Decyzja

1. Gdy nic nie wiadomo, pole ciężaru otwiera się puste, z „–” w środku.
2. „Zapisz serię” z pustym ciężarem nic nie zapisuje, pokazuje „Wpisz ciężar. Jeśli bez obciążenia, wpisz 0” i przechodzi do pola. Tak samo po „Dobiorę sam” i przy edycji zapisanej serii.
3. Wpisane 0 się zapisuje. Dodatkowe obciążenie w ćwiczeniu z masą ciała może zostać puste i liczy się jako 0.

## Rozważana alternatywa

Odrzucanie 0 kg: niektórych maszyn używa się bez talerzy, a własne ćwiczenia mogą nie mieć podanego sprzętu.

## Konsekwencje

- W pierwszej serii nowego ćwiczenia trzeba wpisać jedną rzecz więcej.
- **Zabezpieczenie:** fixture `setValidation.json` (`emptyWeight`) i `readySet.json` (`editor`); `SetEditor.test.tsx` w obu klientach.
