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
import { ReservePicker } from "./ReservePicker";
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
  doubt = null,
  canWarmUp = false,
  canRate = false,
}: {
  set: WorkoutSet;
  /** "600 kg? Ostatnio 60 kg.": the result may be mistyped (ADR 185). */
  doubt?: string | null;
  /** The option "Serie rozgrzewkowe" is on; a set marked before keeps its switch without it. */
  canWarmUp?: boolean;
  /** The set shows its reserve; never with the option "Zapas powtórzeń" off (ADR 159). */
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
  const [rating, setRating] = useState(false);
  // Read once, and over after an edit, so the row does not celebrate again.
  const [isNew, setIsNew] = useState(fresh);
  const timed = isTimedSet(set);
  const reserve = set.repsInReserve != null && !set.warmUp && !timed ? `zapas ${reserveText(set.repsInReserve)}` : null;
  const rated = !timed && !set.warmUp && canRate;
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
        bodyweight={bodyweight}
        unit={unit}
        onUnitChange={onUnitChange}
        onDelete={() => {
          setEditing(false);
          onDelete(set.id, true);
        }}
        onCancel={() => setEditing(false)}
        onConfirm={(weight, value, warmUp) => {
          // Only what changed; no write at all when nothing did (PWA). An edit keeps the kind of the set (ADR 128).
          const patch = {
            ...(weight !== Number(set.weight) && { weight }),
            ...(timed && value !== set.durationSeconds && { durationSeconds: value }),
            ...(!timed && value !== set.repetitions && { repetitions: value }),
            ...(warmUp !== undefined && warmUp !== !!set.warmUp && { warmUp }),
          };
          if (Object.keys(patch).length > 0) onSave(set.id, patch);
          setEditing(false);
        }}
      />
    );
  }

  // With a reserve every row has the same two lines: "Seria 2 … 67,5 kg × 8", then the reserve and the record (ADR 158).
  const two = rated && (canEdit || reserve !== null);
  const badge = record ? (
    <View pointerEvents="none">
      <RecordBadge testID={`set-record-${position}`} play={isNew} delay={180} />
    </View>
  ) : null;
  const what = set.warmUp ? "Edytuj rozgrzewkę" : `Edytuj serię ${position}`;
  // Sets and whole exercises swipe-delete (ADR 014); the row swipes only while editable. "✓ Seria 2 … 67,5 kg × 8" (ADR 080).
  // The edit button lies under the whole row, so the reserve can be a button of its own on it.
  const row = (
    <View style={[styles.setRow, { borderColor: c.border }]} testID={`set-row-${id}`}>
      <View style={styles.line}>
        {canEdit ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${what}: ${timed ? timeText(timeResult(set), unit) : `${weightText(set.weight, unit)} × ${set.repetitions}`}${record ? ", rekord" : ""}`}
            testID={`set-edit-${id}`}
            onPress={() => {
              setIsNew(false);
              setEditing(true);
            }}
            style={StyleSheet.absoluteFill}
          />
        ) : null}
        <View pointerEvents="none" style={styles.check}>
          <Enter from={{ scale: 0.2 }} ms={300} fade={90} delay={70} spring play={isNew}>
            {set.warmUp ? <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.warmUp, { color: c.a2 }]}>R</Text> : <Icon name="check" size={16} strokeWidth={3} color={c.a2} />}
          </Enter>
        </View>
        <View pointerEvents="box-none" style={two ? styles.twoLines : styles.oneLine}>
          <View pointerEvents="none">
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.name, { color: c.textSub }]}>{set.warmUp ? "Rozgrzewka" : `Seria ${position}`}</Text>
          </View>
          {rated && canEdit ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Seria ${position}, ${reserve ?? "zapas nieznany"}, zmień`}
              accessibilityState={{ expanded: rating }}
              testID={`set-reserve-${position}`}
              onPress={() => setRating((on) => !on)}
              style={styles.reserve}
            >
              <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.chip, { color: c.textSub, backgroundColor: c.surface2, borderColor: c.borderMed }]}>{reserve ?? "zapas ?"}</Text>
            </Pressable>
          ) : rated && reserve ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.setUnit, { color: c.textMuted }]}>{reserve}</Text>
          ) : (
            badge
          )}
        </View>
        <View pointerEvents="none" style={two ? [styles.right, styles.twoLines] : styles.right}>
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
        {two ? <View style={styles.badge}>{badge}</View> : null}
        </View>
        {canEdit ? (
          <View pointerEvents="none">
            <Icon name="pencil" size={15} color={c.textMuted} />
          </View>
        ) : null}
      </View>
      {isNew ? <Glow color={c.a1} /> : null}
    </View>
  );
  if (!canEdit) return row;
  return (
    <>
      <SwipeToDelete onDelete={() => onDelete(set.id)}>{row}</SwipeToDelete>
      {doubt ? (
        <View testID={`set-doubt-${position}`} style={styles.doubt}>
          <Text accessibilityLiveRegion="polite" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.doubtText, tabularNums, { color: c.textSub }]}>{doubt}</Text>
          <Pressable
            accessibilityRole="button"
            testID={`set-fix-${position}`}
            onPress={() => {
              setIsNew(false);
              setEditing(true);
            }}
            style={styles.fix}
          >
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.fixText, { color: c.a2 }]}>Popraw</Text>
          </Pressable>
        </View>
      ) : null}
      {rated && rating ? (
        <ReservePicker
          value={set.repsInReserve ?? null}
          onPick={(left) => {
            if (left !== set.repsInReserve) onSave(set.id, { repsInReserve: left });
            setRating(false);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  setRow: { borderTopWidth: 1 },
  doubt: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: -8, paddingLeft: 38 },
  doubtText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
  fix: { minHeight: 44, paddingHorizontal: 8, justifyContent: "center" },
  fixText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 20 },
  line: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10 },
  check: { width: 28, alignItems: "center" },
  warmUp: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  name: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  oneLine: { flexDirection: "row", alignItems: "center", gap: 10 },
  twoLines: { alignSelf: "flex-start", paddingTop: 4 },
  right: { flex: 1, minWidth: 0 },
  badge: { height: 28, alignItems: "flex-end", justifyContent: "center" },
  reserve: { minHeight: 44, marginVertical: -8, alignSelf: "flex-start", justifyContent: "center" },
  chip: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20, paddingHorizontal: 8, paddingVertical: 2, borderWidth: 1, borderRadius: 8, overflow: "hidden" },
  setValues: { flexDirection: "row", alignItems: "baseline", justifyContent: "flex-end", gap: 6 },
  setBig: { fontFamily: pwaBarlow[800], fontSize: 17 },
  setUnit: { fontFamily: fonts.dmSans[500], fontSize: 13 },
  setTimes: { fontFamily: fonts.dmSans[700], fontSize: 14 },
});
