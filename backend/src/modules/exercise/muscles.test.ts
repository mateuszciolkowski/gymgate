import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MUSCLES, bodyParts, exerciseMuscles, exercisePrimaryMuscles, fromLegacy, muscleLabel, similarExercises, toLegacy } from './muscles.js';

// Same cases as the PWA and app parity tests (ADR 029).
const f = JSON.parse(readFileSync(join(__dirname, '../../../../shared/parity/muscles.json'), 'utf8'));

describe('muscles parity fixture', () => {
  it('maps detailed muscles, legacy groups and body parts', () => {
    for (const c of f.toLegacy) expect([c.name, toLegacy(c.muscles)]).toEqual([c.name, c.expected]);
    for (const c of f.fromLegacy) expect([c.name, fromLegacy(c.groups)]).toEqual([c.name, c.expected]);
    for (const c of f.bodyParts) expect([c.name, bodyParts(c.muscles)]).toEqual([c.name, c.expected]);
    for (const c of f.exerciseMuscles)
      expect([c.name, exerciseMuscles(c.exercise), exercisePrimaryMuscles(c.exercise)]).toEqual([c.name, c.muscles, c.primary]);
    for (const c of f.similarExercises) {
      const ex = f.similarAll.find((e: { id: string }) => e.id === c.exercise);
      expect([c.name, similarExercises(ex, f.similarAll, c.limit).map((e: { id: string }) => e.id)]).toEqual([c.name, c.expected]);
    }
  });
});

describe('legacy-only values (ADR 034)', () => {
  it('a generic part kept in a user row reads as its part', () => {
    expect([muscleLabel('BICEPS'), muscleLabel('CALVES'), muscleLabel('BRACHIALIS')]).toEqual(['Biceps', 'Łydki', 'Ramienny']);
    expect(bodyParts(['FOREARMS', 'WRIST_FLEXORS'])).toEqual(['FOREARMS']);
  });
  it('no legacy-only value is offered as a detailed muscle', () => {
    const offered = MUSCLES.map((m) => m.value as string);
    for (const g of ['BACK', 'SHOULDERS', 'BICEPS', 'TRICEPS', 'FOREARMS', 'CALVES']) expect(offered).not.toContain(g);
  });
});
