import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import type { ExerciseRow } from "@/db/repositories";
import { personSets, personSetsChange } from "@/domain/personSets";
import { RepRangeModal } from "@/features/settings/RepRangeModal";
import { HIT_SLOP_Y } from "@/ui/touch";
import { Note } from "./parts";
import { usePersonSettings } from "./usePersonSettings";

/**
 * Sets and repetitions on the rows of a trainee's plan (D-231, PWA useClientSets). They are the trainee's settings of
 * the exercise (ADR 174), not part of the plan, so they are saved at once and do not wait for the plan to be sent.
 */
export function useClientSets(clientId: string, exercises: ExerciseRow[]) {
  const { settings, error, change, retry } = usePersonSettings(clientId);
  const [editing, setEditing] = useState<string | null>(null);
  const of = (id: string | null) => {
    const exercise = exercises.find((e) => e.id === id);
    return settings && exercise ? { id: exercise.id, ...personSets(settings, exercise) } : null;
  };
  const open = of(editing);
  const note = error ? (
    <Pressable testID="client-sets-retry" accessibilityRole="button" hitSlop={HIT_SLOP_Y} onPress={retry} style={styles.note}>
      <Note tone="textSub">Nie wczytano serii i powtórzeń. Spróbuj ponownie</Note>
    </Pressable>
  ) : settings ? (
    <View style={styles.note}>
      <Note>Serie i powtórzenia zapisują się od razu, bez wysyłania planu.</Note>
    </View>
  ) : null;
  const window = settings && open ? (
    <RepRangeModal
      initial={open.range}
      fallback={open.fallback}
      initialSets={open.sets}
      defaultSets={open.defaultSets}
      suggests={open.suggests}
      timed={open.timed}
      measureLabel="Co zapisuje w serii"
      onSetTimed={(timed) => change({ exerciseTimed: { exerciseId: open.id, timed } })}
      onClose={() => setEditing(null)}
      onSave={(range, sets, suggests) => {
        const part = personSetsChange(settings, open.id, range, sets, suggests);
        if (part) change(part);
        setEditing(null);
      }}
    />
  ) : null;
  return { rows: settings ? { textOf: (id: string) => of(id)?.text ?? null, onEdit: setEditing } : undefined, note, window };
}

const styles = StyleSheet.create({ note: { marginTop: 10 } });
