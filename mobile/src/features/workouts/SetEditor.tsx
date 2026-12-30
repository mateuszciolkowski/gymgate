import { useId, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { formatNumber } from "@/domain/numberFormat";
import { pressTimeKey, secondsToDigits, stepTime, TIME_STEP, timeDigits, timeFieldError, timeFieldSeconds, timeFieldText } from "@/domain/setCount";
import { emptyWeightError, validateSet, ValidationError } from "@/domain/validation";
import { fonts, typeScale, MAX_FONT_SCALE, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button } from "@/ui";
import { isTypedSetValue, pressPadKey, stepSetValue } from "@/domain/setStep";
import { fromKg, stepWeight, toKg, unitStep, weightText, type WeightUnit } from "@/domain/weightUnit";
import { loadWeightStep } from "@/features/settings/progressionStore";
import { NumPad, useLowWindow, usePanelHost } from "./NumPad";
import { ReservePicker } from "./ReservePicker";
import { StepField } from "./StepField";
import { UnitSwitch } from "./UnitSwitch";

type Field = "weight" | "reps";

/** Weight as typed ("62,5" on a Polish keyboard) to a number; empty means 0. */
export const parseWeight = (text: string): number =>
  text.trim() === "" ? 0 : Number(text.replace(",", "."));

interface SetEditorProps {
  setNumber: number;
  initialWeight: string;
  initialReps: string;
  testIDPrefix: string;
  /** Bodyweight exercise (ADR 039): the weight is the added load. */
  bodyweight?: boolean;
  /** A set done for time (#591): seconds in the place of repetitions, in `initialReps` and `onConfirm`; the weight may stay empty. */
  timed?: boolean;
  /** How this machine is measured (ADR 085). Weights come in and go out in kg; only this editor shows the unit. */
  unit?: WeightUnit;
  /** "kg | lb" in the panel; without it there is no switch. */
  onUnitChange?: (unit: WeightUnit) => void;
  /** A saved set: "Usuń serię" under the save. */
  onDelete?: () => void;
  /** The switch "Rozgrzewka" (ADR 154) and how it starts; without it there is no switch. */
  warmUp?: boolean;
  /** Repetitions left in reserve (ADR 157) and how it starts, in a saved set; without it there is no choice. */
  reserve?: number | null;
  onConfirm: (weight: number, reps: number, warmUp?: boolean, reserve?: number | null) => void;
  onCancel: () => void;
}

/**
 * Editor of one set, the new-set draft and a saved set being edited (ADR 094, PWA SetEditor): a row in the list with the
 * values as they change, and one panel at the bottom of the screen with the fields, the steps, the digits and the save.
 */
export function SetEditor({
  setNumber,
  initialWeight,
  initialReps,
  testIDPrefix,
  bodyweight = false,
  timed = false,
  unit = "kg",
  onUnitChange,
  onDelete,
  warmUp,
  reserve,
  onConfirm,
  onCancel,
}: SetEditorProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const inUnit = (kg: string, u: WeightUnit) => (kg.trim() === "" ? "" : String(fromKg(Number(kg), u)));
  const [weight, setWeight] = useState(() => inUnit(initialWeight, unit));
  // Where the number comes from: a typed one stays when the unit changes, any other is converted; an untouched one is saved as it was.
  const [origin, setOrigin] = useState<"given" | "stepped" | "typed">("given");
  const [shownUnit, setShownUnit] = useState(unit);
  // Switching there and back gives the same number: 62,5 kg is 137,8 lb, which alone would come back as 62,51.
  const [converted, setConverted] = useState<{ from: string; to: string } | null>(null);
  if (unit !== shownUnit) {
    setShownUnit(unit);
    if (weight.trim() !== "" && origin !== "typed") {
      const next = converted?.to === weight ? converted.from : inUnit(origin === "given" ? initialWeight : String(toKg(Number(weight), shownUnit)), unit);
      setConverted({ from: weight, to: next });
      setWeight(next);
    }
  }
  // Seconds are kept as the digits typed: "130" is 1:30.
  const [reps, setReps] = useState(() => (timed ? secondsToDigits(Number(initialReps)) : initialReps));
  const shownReps = timed ? timeFieldText(reps) : reps;
  const [isWarmUp, setIsWarmUp] = useState(warmUp ?? false);
  const [left, setLeft] = useState(reserve ?? null);
  const title = isWarmUp ? "Rozgrzewka" : `Seria ${setNumber}`;
  const [error, setError] = useState<string | null>(null);
  // The field the digits go to; it stays when the focus leaves the panel.
  const [active, setActive] = useState<Field>(timed ? "reps" : "weight");
  // The value is selected on entry, so the first key replaces it.
  const [selected, setSelected] = useState(true);
  const row = useRef<ComponentRef<typeof View>>(null);
  const weightInput = useRef<ComponentRef<typeof TextInput>>(null);
  const low = useLowWindow();
  const host = usePanelHost();
  const id = useId();

  // State keeps a dot (as the API does), the field shows a comma.
  const changeTime = (digits: string) => {
    setReps(digits);
    setSelected(false);
    setError(null);
  };
  const change = (field: Field, text: string) => {
    if (timed && field === "reps") return changeTime(timeDigits(text));
    const shown = text.replace(".", ",");
    if (!isTypedSetValue(shown, field === "weight")) return;
    (field === "weight" ? setWeight : setReps)(shown.replace(",", "."));
    if (field === "weight") setOrigin("typed");
    setSelected(false);
    setError(null);
  };

  const press = (key: string) => {
    if (timed && active === "reps") return changeTime(pressTimeKey(reps, key, selected));
    const text = (active === "weight" ? weight : reps).replace(".", ",");
    const next = pressPadKey(text, key, selected ? 0 : text.length, text.length, active === "weight");
    if (next) change(active, next.text);
  };

  const fieldProps = (field: Field, length: number) => ({
    showSoftInputOnFocus: false,
    // The pad types over the whole value or at its end, so the field shows exactly that.
    ...(active === field && { selection: { start: selected ? 0 : length, end: length } }),
    onFocus: () => {
      setActive(field);
      setSelected(true);
    },
    // Only when the panel is drawn anew (back from another screen): the field in use takes the focus again.
    autoFocus: active === field,
    onChangeText: (text: string) => change(field, text),
  });

  const confirm = () => {
    const missing = emptyWeightError(weight, bodyweight || timed);
    if (missing) {
      setError(missing);
      weightInput.current?.focus();
      return;
    }
    const w = parseWeight(weight);
    const r = timed ? timeFieldSeconds(reps) : reps.trim() === "" ? NaN : Number(reps);
    try {
      validateSet(w, timed ? 1 : r);
    } catch (e) {
      setError(
        e instanceof ValidationError ? e.message : "Wpisz ciężar od 0 do 9999,99 kg i co najmniej 1 powtórzenie",
      );
      return;
    }
    const badTime = timed && timeFieldError(reps);
    if (badTime) return setError(badTime);
    const kg = origin === "given" ? parseWeight(initialWeight) : toKg(w, unit);
    if (reserve !== undefined) onConfirm(kg, r, warmUp === undefined ? undefined : isWarmUp, left);
    else if (warmUp === undefined) onConfirm(kg, r);
    else onConfirm(kg, r, isWarmUp);
  };

  const repsLabel = timed ? "Czas (min:s)" : "Powtórzenia";
  const weightLabel = bodyweight ? `+ obciążenie (${unit})` : `Ciężar (${unit})`;
  const input = [
    styles.input,
    low && styles.inputLow,
    display(800),
    tabularNums,
    { color: c.text },
  ];
  const panel = (
    <View style={styles.panel}>
      <View style={styles.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="Anuluj" testID={`${testIDPrefix}-cancel`} onPress={onCancel} style={[styles.side, styles.cancel]}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.cancelText, { color: c.textSub }]}>Anuluj</Text>
        </Pressable>
        <View style={styles.titleBox}>
          <Text accessibilityRole="header" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.title, { color: c.text }]}>{title}</Text>
          {unit === "lb" && Number(weight) > 0 ? (
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} testID={`${testIDPrefix}-in-kg`} style={[styles.hint, tabularNums, { color: c.textMuted }]}>
              {`W historii: ${weightText(toKg(Number(weight), "lb"), "kg")}`}
            </Text>
          ) : null}
        </View>
        <View style={styles.side}>{onUnitChange ? <UnitSwitch unit={unit} onChange={onUnitChange} testID={`${testIDPrefix}-unit`} /> : null}</View>
      </View>
      <View style={styles.fields}>
        <StepField
          label={weightLabel}
          what="ciężar"
          unit={` ${unit}`}
          step={unitStep(loadWeightStep(), unit)}
          testID={`${testIDPrefix}-weight-step`}
          active={active === "weight"}
          shown={weight.replace(".", ",")}
          onStep={(d) => {
            setOrigin((o) => (o === "typed" ? o : "stepped"));
            setWeight((v) => String(stepWeight(v, d, "", unit)));
            setError(null);
          }}
        >
          <TextInput
            maxFontSizeMultiplier={1}
            accessibilityLabel={weightLabel}
            testID={`${testIDPrefix}-weight`}
            ref={weightInput}
            {...fieldProps("weight", weight.length)}
            value={weight.replace(".", ",")}
            keyboardType="decimal-pad"
            placeholder={bodyweight || timed ? "0" : "?"}
            placeholderTextColor={c.textMuted}
            selectionColor={c.a1}
            style={input}
          />
        </StepField>
        <StepField
          label={repsLabel}
          what={timed ? "czas" : "powtórzenia"}
          step={timed ? TIME_STEP : 1}
          unit={timed ? " s" : ""}
          testID={`${testIDPrefix}-reps-step`}
          active={active === "reps"}
          shown={shownReps}
          onStep={(d) => {
            setReps((v) => (timed ? stepTime(v, d) : String(stepSetValue(v, d, 1))));
            setError(null);
          }}
        >
          <TextInput
            maxFontSizeMultiplier={1}
            accessibilityLabel={repsLabel}
            testID={`${testIDPrefix}-reps`}
            {...fieldProps("reps", shownReps.length)}
            value={shownReps}
            keyboardType="number-pad"
            placeholder={timed ? "0:00" : "1"}
            placeholderTextColor={c.textMuted}
            selectionColor={c.a1}
            style={input}
          />
        </StepField>
      </View>
      {warmUp !== undefined ? (
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: isWarmUp }} accessibilityLabel="Rozgrzewka" accessibilityHint="Nie liczy się do wyników" testID={`${testIDPrefix}-warm-up`} onPress={() => setIsWarmUp((on) => !on)} style={styles.warmUp}>
          <View style={styles.warmUpText}>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.warmUpLabel, { color: c.text }]}>Rozgrzewka</Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.warmUpNote, { color: c.textSub }]}>Nie liczy się do wyników</Text>
          </View>
          <View style={[styles.track, { backgroundColor: isWarmUp ? c.a1 : c.surface2, borderColor: isWarmUp ? c.a1 : c.borderMed, alignItems: isWarmUp ? "flex-end" : "flex-start" }]}>
            <View style={[styles.thumb, { backgroundColor: isWarmUp ? c.onAccent : c.textSub }]} />
          </View>
        </Pressable>
      ) : null}
      {reserve !== undefined && !isWarmUp ? (
        <View style={styles.reserve}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.warmUpLabel, { color: c.text }]}>W zapasie</Text>
          <View style={styles.warmUpText}>
            <ReservePicker value={left} onPick={setLeft} />
          </View>
        </View>
      ) : null}
      {error ? <Text accessibilityRole="alert" maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.error, { color: c.error }]}>{error}</Text> : null}
      <NumPad decimal={active === "weight"} onKey={press} />
      {/* Full width in thumb reach (#206). */}
      <Button size="lg" fullWidth testID={`${testIDPrefix}-confirm`} onPress={confirm}>
        Zapisz serię
      </Button>
      {onDelete ? (
        <Pressable accessibilityRole="button" testID={`${testIDPrefix}-delete`} onPress={onDelete} style={styles.delete}>
          <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.deleteText, { color: c.error }]}>Usuń serię</Text>
        </Pressable>
      ) : null}
    </View>
  );

  // The panel is drawn by the provider above the app: every render hands it the current one, closing takes it away.
  useLayoutEffect(() => {
    host?.(id, { node: panel, editor: row, onCancel });
  });
  useLayoutEffect(() => () => host?.(id, null), [host, id]);

  const value = [styles.rowValue, display(800), tabularNums, { color: c.text }];
  return (
    <>
      <View
        ref={row}
        collapsable={false}
        testID={`${testIDPrefix}-row`}
        importantForAccessibility="no-hide-descendants"
        accessibilityElementsHidden
        style={[styles.row, { backgroundColor: c.recordBg }]}
      >
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.rowTitle, { color: c.a2 }]}>{title}</Text>
        {!timed || Number(weight) > 0 ? (
          <>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={value}>{weight.trim() === "" ? (bodyweight ? "0" : "?") : formatNumber(Number(weight))}</Text>
            <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={[styles.rowUnit, { color: c.textMuted }]}>{`${unit} ${timed ? "·" : "×"}`}</Text>
          </>
        ) : null}
        <Text maxFontSizeMultiplier={MAX_FONT_SCALE} style={value}>{shownReps.trim() || "?"}</Text>
      </View>
      {host ? null : panel}
    </>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, borderRadius: 12 },
  rowTitle: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21 },
  rowValue: { fontFamily: pwaBarlow[800], fontSize: 17 },
  rowUnit: { fontFamily: fonts.dmSans[500], fontSize: 13 },
  panel: { gap: 10 },
  head: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 },
  side: { width: 104 },
  cancel: { minHeight: 44, justifyContent: "center", paddingHorizontal: 4 },
  cancelText: { fontFamily: fonts.dmSans[600], fontSize: 15, lineHeight: 21 },
  titleBox: { flex: 1, minWidth: 0, alignItems: "center" },
  title: { fontFamily: fonts.dmSans[700], fontSize: 16, lineHeight: 20 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, lineHeight: 16.5, textAlign: "center" },
  fields: { flexDirection: "row", gap: 12 },
  input: { flex: 1, minWidth: 0, paddingHorizontal: 4, paddingVertical: 0, textAlign: "center", fontFamily: pwaBarlow[800], fontSize: 36 },
  inputLow: { fontSize: 28 },
  warmUp: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 4 },
  reserve: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 4 },
  warmUpText: { flex: 1, minWidth: 0 },
  warmUpLabel: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  warmUpNote: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16 },
  track: { width: 48, height: 28, borderRadius: 14, borderWidth: 1, padding: 4 },
  thumb: { width: 18, height: 18, borderRadius: 9 },
  delete: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  deleteText: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  error: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18, textAlign: "center" },
});
