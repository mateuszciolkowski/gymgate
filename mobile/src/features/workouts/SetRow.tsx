import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { WorkoutSet } from "@/domain/types";
import { formatNumber } from "@/domain/numberFormat";
import { formatRest } from "@/domain/restTimer";
import { isTimedSet, reserveText, timeResult, timeText } from "@/domain/timedSets";
import { fromKg, weightText, type WeightUnit } from "@/domain/weightUnit";
import { fonts, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { Enter, Glow } from "@/ui/motion";
import { RecordBadge } from "./RecordBadge";
import { SetEditor } from "./SetEditor";
import { SwipeToDelete } from "./SwipeToDelete";

/** A saved set: tap to edit it; deleting is in the editor or a swipe (ADR 076), so the two targets cannot be mixed up. */
export function SetRow({
  set,
  canEdit,
  bodyweight = false,
  unit = "kg",
  onUnitChange,
  onSave,
  onDelete,
  position,
  fresh = false,
  record = false,
  canWarmUp = false,
  canRate = false,
}: {
  set: WorkoutSet;
  /** The option "Serie rozgrzewkowe" is on; a set marked before keeps its switch without it. */
  canWarmUp?: boolean;
  /** The option "Zapas powtórzeń" is on; a set rated before keeps its choice without it. */
  canRate?: boolean;
  /** From `setPlaces`, shown as "Seria N"; the stored number has gaps after a delete. */
  position: number;
  canEdit: boolean;
  bodyweight?: boolean;
  /** How this machine is measured (ADR 085); the set itself is in kg. */
  unit?: WeightUnit;
  onUnitChange?: (unit: WeightUnit) => void;
  onSave: (setId: string, data: { weight?: number; repetitions?: number; durationSeconds?: number; warmUp?: boolean; repsInReserve?: number | null }) => void;
  /** `fromEditor`: "Usuń serię" in the panel; a swipe already moved the row away itself. */
  onDelete: (id: string, fromEditor?: boolean) => void;
  /** Saved just now: a glow and a tick that lands (#613). */
  fresh?: boolean;
  /** Beats every earlier workout, shown while the workout is in progress. */
  record?: boolean;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [editing, setEditing] = useState(false);
  // Read once, and over after an edit, so the row does not celebrate again.
  const [isNew, setIsNew] = useState(fresh);
  const timed = isTimedSet(set);
  const reserve = set.repsInReserve != null && !set.warmUp && !timed ? `zapas ${reserveText(set.repsInReserve)}` : null;
  // A warm-up shares the number of the set after it.
  const id = set.warmUp ? `w${position}` : position;

  if (editing) {
    return (
      <SetEditor
        setNumber={position}
        initialWeight={set.weight}
        timed={timed}
        initialReps={String(timed ? set.durationSeconds : set.repetitions)}
        testIDPrefix={`set-${id}`}
        warmUp={!timed && (canWarmUp || set.warmUp) ? !!set.warmUp : undefined}
        reserve={!timed && (canRate || set.repsInReserve != null) ? (set.repsInReserve ?? null) : undefined}
        bodyweight={bodyweight}
        unit={unit}
        onUnitChange={onUnitChange}
        onDelete={() => {
          setEditing(false);
          onDelete(set.id, true);
        }}
        onCancel={() => setEditing(false)}
        onConfirm={(weight, value, warmUp, left) => {
          // Only what changed; no write at all when nothing did (PWA). An edit keeps the kind of the set (ADR 128).
          const patch = {
            ...(weight !== Number(set.weight) && { weight }),
            ...(timed && value !== set.durationSeconds && { durationSeconds: value }),
            ...(!timed && value !== set.repetitions && { repetitions: value }),
            ...(warmUp !== undefined && warmUp !== !!set.warmUp && { warmUp }),
            ...(left !== undefined && left !== (set.repsInReserve ?? null) && { repsInReserve: left }),
          };
          if (Object.keys(patch).length > 0) onSave(set.id, patch);
          setEditing(false);
        }}
      />
    );
  }

  // Sets and whole exercises swipe-delete (ADR 014); the row swipes only while editable. "✓ Seria 2 … 67,5 kg × 8" (ADR 080).
  const values = (
    <>
      <View style={styles.check}>
        <Enter from={{ scale: 0.2 }} ms={300} fade={90} delay={70} spring play={isNew}>
          {set.warmUp ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.warmUp, { color: c.a2 }]}>R</Text> : <Icon name="check" size={16} strokeWidth={3} color={c.a2} />}
        </Enter>
      </View>
      <View>
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.name, { color: c.textSub }]}>{set.warmUp ? "Rozgrzewka" : `Seria ${position}`}</Text>
        {reserve ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.reserve, { color: c.textMuted }]}>{reserve}</Text> : null}
      </View>
      {record ? <RecordBadge testID={`set-record-${position}`} play={isNew} delay={180} /> : null}
      <View style={styles.setValues}>
        {!timed || Number(set.weight) > 0 ? (
          <>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setBig, display(800), tabularNums, { color: c.text }]}>{formatNumber(fromKg(Number(set.weight), unit))}</Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setUnit, { color: c.textMuted }]}>{unit}</Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setTimes, { color: c.textMuted }]}>{timed ? "·" : "×"}</Text>
          </>
        ) : null}
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setBig, display(800), tabularNums, { color: c.text }]}>{timed ? formatRest(set.durationSeconds ?? 0) : set.repetitions}</Text>
      </View>
    </>
  );
  const row = (
    <View style={[styles.setRow, { borderColor: c.border }]} testID={`set-row-${id}`}>
      {canEdit ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${set.warmUp ? "Edytuj rozgrzewkę" : `Edytuj serię ${position}`}: ${timed ? timeText(timeResult(set), unit) : `${weightText(set.weight, unit)} × ${set.repetitions}`}${reserve ? `, ${reserve}` : ""}${record ? ", rekord" : ""}`}
          testID={`set-edit-${id}`}
          onPress={() => {
            setIsNew(false);
            setEditing(true);
          }}
          style={styles.line}
        >
          {values}
          <Icon name="pencil" size={15} color={c.textMuted} />
        </Pressable>
      ) : (
        <View style={styles.line}>{values}</View>
      )}
      {isNew ? <Glow color={c.a1} /> : null}
    </View>
  );
  return canEdit ? <SwipeToDelete onDelete={() => onDelete(set.id)}>{row}</SwipeToDelete> : row;
}

const styles = StyleSheet.create({
  setRow: { borderTopWidth: 1 },
  line: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 },
  check: { width: 28, alignItems: "center" },
  warmUp: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  name: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  reserve: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  setValues: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "baseline", justifyContent: "flex-end", gap: 6 },
  setBig: { fontFamily: pwaBarlow[800], fontSize: 17 },
  setUnit: { fontFamily: fonts.dmSans[500], fontSize: 13 },
  setTimes: { fontFamily: fonts.dmSans[700], fontSize: 14 },
});
