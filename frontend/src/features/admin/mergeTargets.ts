import { normalize } from "@/utils/fuzzyMatch";
import type { AdminExercise } from "./adminApi";

const words = (name: string) => new Set(normalize(name).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2).map((w) => w.slice(0, 5)));

/** 0-1: how much the names have in common; word endings do not count ("siady", "siad"). */
function likeness(a: AdminExercise, b: AdminExercise): number {
  const [x, y] = [words(a.name), words(b.name)];
  const common = [...x].filter((w) => y.has(w)).length;
  const muscle = (a.primaryMuscles ?? []).some((m) => b.primaryMuscles?.includes(m)) ? 0.1 : 0;
  return common / Math.max(1, x.size + y.size - common) + muscle + (a.equipment && a.equipment === b.equipment ? 0.05 : 0);
}

/** Exercises the double can be merged into (ADR 123): shared ones and the same person's, the most alike first. */
export const mergeTargets = (double: AdminExercise, all: AdminExercise[]): AdminExercise[] =>
  all
    .filter((e) => e.id !== double.id && (!e.author || e.author.userId === double.author?.userId))
    .map((e) => ({ e, score: likeness(double, e) }))
    .sort((a, b) => b.score - a.score || a.e.name.localeCompare(b.e.name, "pl"))
    .map(({ e }) => e);
