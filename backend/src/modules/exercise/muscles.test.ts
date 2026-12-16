import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { bodyParts, exerciseMuscles, exercisePrimaryMuscles, fromLegacy, similarExercises, toLegacy } from './muscles.js';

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
