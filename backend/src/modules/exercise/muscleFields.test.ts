import { describe, expect, it } from 'vitest';
import type { MuscleGroup } from '@prisma/client';
import { resolveMuscleFields } from './exercise.service.js';

const m = (...xs: string[]) => xs as MuscleGroup[];
const stored = {
  muscles: m('SIDE_DELTS', 'TRICEPS'),
  primaryMuscles: m('SIDE_DELTS'),
  muscleGroups: m('SHOULDERS', 'TRICEPS'),
  primaryMuscleGroups: m('SHOULDERS'),
};

describe('resolveMuscleFields (ADR 029)', () => {
  it('derives the legacy groups from detailed muscles', () => {
    expect(resolveMuscleFields({ muscles: m('UPPER_CHEST', 'FRONT_DELTS', 'TRICEPS'), primaryMuscles: m('UPPER_CHEST') })).toEqual({
      muscles: m('UPPER_CHEST', 'FRONT_DELTS', 'TRICEPS'),
      primaryMuscles: m('UPPER_CHEST'),
      muscleGroups: m('CHEST', 'SHOULDERS', 'TRICEPS'),
      primaryMuscleGroups: m('CHEST'),
    });
  });

  it('old build: detailed muscles from the legacy groups', () => {
    expect(resolveMuscleFields({ muscleGroups: m('BACK', 'BICEPS') })).toEqual({
      muscleGroups: m('BACK', 'BICEPS'),
      primaryMuscleGroups: m('BACK'),
      muscles: m('LATS', 'MIDDLE_BACK', 'BICEPS_LONG', 'BICEPS_SHORT', 'BRACHIALIS'),
      primaryMuscles: m('LATS', 'MIDDLE_BACK'),
    });
  });

  it('old build resending the stored groups keeps the detailed muscles', () => {
    expect(resolveMuscleFields({ muscleGroups: m('TRICEPS', 'SHOULDERS'), primaryMuscleGroups: m('SHOULDERS') }, stored)).toEqual({
      ...stored,
      muscleGroups: m('TRICEPS', 'SHOULDERS'),
    });
  });

  it('old build changing the groups coarsens the muscles', () => {
    expect(resolveMuscleFields({ muscleGroups: m('SHOULDERS') }, stored)?.muscles).toEqual(m('FRONT_DELTS', 'SIDE_DELTS', 'REAR_DELTS'));
  });

  it('only primary muscles sent: list kept, legacy re-derived', () => {
    expect(resolveMuscleFields({ primaryMuscles: m('TRICEPS') }, stored)).toEqual({
      muscles: m('SIDE_DELTS', 'TRICEPS'),
      primaryMuscles: m('TRICEPS'),
      muscleGroups: m('SHOULDERS', 'TRICEPS'),
      primaryMuscleGroups: m('TRICEPS'),
    });
  });

  it('no muscle field: nothing to write', () => {
    expect(resolveMuscleFields({}, stored)).toBeUndefined();
  });
});
