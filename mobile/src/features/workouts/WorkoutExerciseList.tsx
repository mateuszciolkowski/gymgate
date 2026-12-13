import { StyleSheet, Text, View } from "react-native";
import type { PreviousSetData } from "@/domain/previousSets";
import type { ExerciseHistory } from "@/domain/progression";
import type { ExerciseStatsResult } from "@/domain/stats";
import type { WorkoutItem } from "@/domain/types";
import { fonts, useTheme } from "@/theme";
import { WorkoutItemCard, type ItemCardProps } from "./WorkoutItemCard";

interface Props {
  /** Items sorted by `orderInWorkout`, with a pending-delete set already hidden. */
  items: WorkoutItem[];
  isCompleted: boolean;
  canEdit: boolean;
  expanded: string | null;
  fresh: string | null;
  stats: Map<string, ExerciseStatsResult>;
  latestSetsByExerciseId: Map<string, string>;
  previousSetsByExerciseId: Map<string, PreviousSetData[]>;
  historyByExerciseId: Map<string, ExerciseHistory> | null;
  onToggle: ItemCardProps["onToggle"];
  onAddSet: ItemCardProps["onAddSet"];
  onUpdateSet: ItemCardProps["onUpdateSet"];
  onDeleteSet: ItemCardProps["onDeleteSet"];
  onDeleteItem: ItemCardProps["onDeleteItem"];
  onSwipeDeleteItem: ItemCardProps["onSwipeDeleteItem"];
  onUpdateNotes: ItemCardProps["onUpdateNotes"];
}

/** The exercise cards of the workout, or the empty state (PWA WorkoutExerciseList). */
export function WorkoutExerciseList({
  items,
  isCompleted,
  canEdit,
  expanded,
  fresh,
  stats,
  latestSetsByExerciseId,
  previousSetsByExerciseId,
  historyByExerciseId,
  onToggle,
  onAddSet,
  onUpdateSet,
  onDeleteSet,
  onDeleteItem,
  onSwipeDeleteItem,
  onUpdateNotes,
}: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.list}>
      {items.length === 0 ? (
        <View style={[styles.none, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.noneTitle, { color: c.text }]}>Brak ćwiczeń w tej sesji</Text>
          {!isCompleted ? (
            <Text style={[styles.noneHint, { color: c.textMuted }]}>
              Kliknij „Dodaj ćwiczenie” na dole ekranu
            </Text>
          ) : null}
        </View>
      ) : (
        items.map((item, index) => (
          <WorkoutItemCard
            key={item.id}
            item={item}
            number={index + 1}
            canEdit={canEdit}
            isExpanded={expanded === item.id}
            autoDraft={fresh === item.id}
            stats={stats.get(item.exerciseId)}
            lastSetsSummary={latestSetsByExerciseId.get(item.exerciseId)}
            previousSets={previousSetsByExerciseId.get(item.exerciseId)}
            history={historyByExerciseId?.get(item.exerciseId)}
            onToggle={onToggle}
            onAddSet={onAddSet}
            onUpdateSet={onUpdateSet}
            onDeleteSet={onDeleteSet}
            onDeleteItem={onDeleteItem}
            onSwipeDeleteItem={onSwipeDeleteItem}
            onUpdateNotes={onUpdateNotes}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 12 },
  none: {
    alignItems: "center",
    paddingVertical: 48,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
  },
  noneTitle: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 22.5, marginBottom: 4 },
  noneHint: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, textAlign: "center" },
});
