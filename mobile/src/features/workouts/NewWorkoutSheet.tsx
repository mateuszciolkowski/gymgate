import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createWorkout, getDefaultGym, getProfile, listWorkouts } from "@/db/repositories";
import type { Db } from "@/db/types";
import { activeGroup, dayTitle, recommendedDayId, startDays } from "@/domain/planDays";
import { GymField } from "@/features/gyms/GymField";
import type { GymChoice } from "@/features/gyms/GymPicker";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { confirmDiscard, Icon, showToast, TextField } from "@/ui";
import type { WorkoutPlan } from "@/domain/types";
import { HIT_SLOP } from "@/ui/touch";
import { nextWorkoutName, planLabel, startPlans, workoutDateIso } from "./newWorkout";
import { usePlansForNewWorkout } from "./queries";

const longDate = (d: Date) => d.toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });

/** Bottom sheet "Nowy trening": creates the workout locally and opens it. */
export function NewWorkoutSheet() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const act = useAction();
  const { userId } = useDb();
  const plans = usePlansForNewWorkout(userId);
  // The active plan's days come first, the next one marked as on Start (ADR 073); the rest without them.
  const activeKey = useDbQuery(useCallback((db: Db) => getProfile(db)?.activePlanKey ?? null, []));
  const active = useMemo(() => activeGroup(plans.filter((p) => p.creatorUserId === userId), activeKey), [plans, userId, activeKey]);
  const workouts = useDbQuery(useCallback((db: Db) => (activeKey ? listWorkouts(db, { status: "COMPLETED" }) : []), [activeKey]));
  const recommendedId = active ? recommendedDayId(active.days, workouts) : null;
  const { favorites, others } = useMemo(() => startPlans(plans.filter((p) => !active?.days.includes(p)), userId), [plans, active, userId]);
  const [showOthers, setShowOthers] = useState(false);
  const today = new Date();
  const [name, setName] = useState("");
  const defaultGym = useDbQuery(getDefaultGym);
  const [pickedGym, setPickedGym] = useState<GymChoice | null>(null);
  const gym = pickedGym ?? { gymId: defaultGym?.id ?? null, gymName: defaultGym?.name ?? "" };
  const [day, setDay] = useState(new Date(today.getFullYear(), today.getMonth(), today.getDate()));
  const [dateOpen, setDateOpen] = useState(false);
  const [showOptions, setShowOptions] = useState(false);
  const [busy, setBusy] = useState(false);

  const close = () => (router.canGoBack() ? router.back() : router.replace("/home"));
  const startDay = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const dirty = !busy && (name.trim() !== "" || pickedGym !== null || day.getTime() !== startDay);
  /** A tap outside asks first when the options were filled in (#291). */
  const dismiss = () => (dirty ? void confirmDiscard().then((leave) => leave && close()) : close());

  const openDate = () => {
    if (Platform.OS === "android") {
      DateTimePickerAndroid.open({ value: day, mode: "date", maximumDate: today, onChange: (_e, d) => d && setDay(d) });
    } else {
      setDateOpen((v) => !v);
    }
  };

  /** One tap starts the workout (#166), with the plan or empty; the options are used when filled in. */
  const start = (plan?: WorkoutPlan) => {
    if (busy) return;
    setBusy(true);
    try {
      const w = act((ctx) =>
        createWorkout(ctx, {
          workoutDate: workoutDateIso(day),
          workoutName: nextWorkoutName(name, plan) || undefined,
          gymName: gym.gymName || undefined,
          gymId: gym.gymId,
          workoutPlanId: plan?.id,
        }),
      );
      router.replace({ pathname: "/workout/[id]", params: { id: w.id } });
    } catch {
      showToast("Błąd tworzenia treningu");
      setBusy(false);
    }
  };

  const input = [styles.input, { backgroundColor: c.surface2, borderColor: c.border, color: c.text }];

  return (
    <View style={styles.root}>
      <Pressable style={styles.backdrop} onPress={dismiss} accessibilityLabel="Zamknij" />
      <KeyboardAvoidingView behavior="padding" style={styles.avoid} pointerEvents="box-none">
        <View
          style={[
            styles.sheet,
            { backgroundColor: c.surface, borderColor: c.borderMed, paddingBottom: 32 + Math.max(insets.bottom - 16, 0), boxShadow: toBoxShadow(theme.shadowElevated) },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: c.surface3 }]} />
          <Text style={[styles.title, display(800, true), { color: c.text }]}>Nowy trening</Text>
          <Text style={[styles.subtitle, { color: c.textMuted }]}>Dotknij, żeby zacząć</Text>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.form} contentContainerStyle={styles.formContent}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: showOptions }}
              testID="workout-options"
              hitSlop={HIT_SLOP}
              onPress={() => setShowOptions((v) => !v)}
              style={styles.options}
            >
              <Text style={[styles.optionsText, { color: c.textSub }]}>Więcej opcji</Text>
              <View style={{ transform: [{ rotate: showOptions ? "180deg" : "0deg" }] }}>
                <Icon name="chevronDown" size={14} color={c.textSub} />
              </View>
            </Pressable>
            {showOptions ? (
              <>
            <Field label="Nazwa treningu" optional>
              <TextField testID="workout-name" value={name} onChangeText={setName} placeholder="np. Klatka + Triceps" />
            </Field>
            <Field label="Siłownia" optional>
              <GymField testID="workout-gym" value={gym} onChange={setPickedGym} />
            </Field>
            <Field label="Data treningu">
              <Pressable accessibilityRole="button" testID="workout-date" onPress={openDate} style={[input, styles.picker]}>
                <Text style={[styles.pickerText, { color: c.text }]}>{longDate(day)}</Text>
                <Icon name="calendar" color={c.textMuted} />
              </Pressable>
              {dateOpen && Platform.OS === "ios" ? (
                <DateTimePicker value={day} mode="date" display="inline" maximumDate={today} locale="pl-PL" themeVariant={theme.isDark ? "dark" : "light"} accentColor={c.a1} onChange={(_e, d) => d && setDay(d)} />
              ) : null}
            </Field>
              </>
            ) : null}

            <View style={styles.rows}>
              {active ? (
                <View testID="sheet-active-plan" style={styles.activePlan}>
                  <Text style={[styles.label, styles.activeName, { color: c.textSub }]}>{active.name}</Text>
                  {startDays(active.days).map((d) => (
                    <StartRow key={d.id} testID={`plan-option-${d.id}`} label={dayTitle(d)} subLabel={d.id === recommendedId ? "Zalecany dziś" : d.dayOptional ? "Dodatkowy" : undefined} recommended={d.id === recommendedId} detail={`${d.items.length} ćw.`} disabled={busy} onPress={() => start(d)} />
                  ))}
                </View>
              ) : null}
              <StartRow testID="workout-submit" label="Pusty trening" disabled={busy} onPress={() => start()} />
              {!active && favorites.length + others.length === 0 ? (
                <Text testID="no-own-plans" style={[styles.subtitle, { color: c.textMuted, textAlign: "center" }]}>
                  Nie masz jeszcze planów. Gotowy plan skopiujesz w zakładce Plany → Gotowe.
                </Text>
              ) : null}
              {favorites.map((p) => (
                <StartRow key={p.id} testID={`plan-option-${p.id}`} label={planLabel(p)} subLabel={planLabel(p) === p.name ? undefined : p.name} favorite={p.isFavorite} detail={`${p.items.length} ćw.`} disabled={busy} onPress={() => start(p)} />
              ))}
              {/* Above the other plans, so they fold back from the same place (#287). */}
              {others.length > 0 ? (
                <Pressable accessibilityRole="button" accessibilityState={{ expanded: showOthers }} testID="plans-show-others" hitSlop={HIT_SLOP} onPress={() => setShowOthers((v) => !v)} style={styles.others}>
                  <Text style={[styles.othersText, { color: c.a2 }]}>{showOthers ? "Zwiń pozostałe plany" : `Pozostałe plany (${others.length})`}</Text>
                </Pressable>
              ) : null}
              {showOthers
                ? others.map((p) => (
                    <StartRow key={p.id} testID={`plan-option-${p.id}`} label={planLabel(p)} subLabel={planLabel(p) === p.name ? undefined : p.name} favorite={p.isFavorite} detail={`${p.items.length} ćw.`} disabled={busy} onPress={() => start(p)} />
                  ))
                : null}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

interface StartRowProps {
  testID: string;
  label: string;
  subLabel?: string;
  detail?: string;
  favorite?: boolean;
  /** The active plan's next day: accent border and note. */
  recommended?: boolean;
  disabled: boolean;
  onPress: () => void;
}

function StartRow({ testID, label, subLabel, detail, favorite, recommended, disabled, onPress }: StartRowProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { backgroundColor: pressed ? c.surface3 : c.surface2, borderColor: recommended ? c.a1 : c.border, opacity: disabled ? 0.5 : 1 }]}
    >
      {favorite ? <Text accessibilityLabel="Ulubiony" style={{ color: c.a1 }}>★</Text> : null}
      <View style={styles.flex}>
        <Text style={[styles.rowLabel, { color: c.text }]}>{label}</Text>
        {subLabel ? <Text style={[styles.rowDetail, { color: recommended ? c.a1 : c.textMuted }]}>{subLabel}</Text> : null}
      </View>
      {detail ? <Text style={[styles.rowDetail, { color: c.textMuted }]}>{detail}</Text> : null}
      <View style={styles.rowArrow}>
        <Icon name="chevronDown" size={14} strokeWidth={2.5} color={c.a2} />
      </View>
    </Pressable>
  );
}

function Field({ label, optional, children }: { label: string; optional?: boolean; children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View>
      <Text style={[styles.label, { color: theme.colors.textSub }]}>
        {label}
        {optional ? <Text style={styles.optional}> (opcjonalnie)</Text> : null}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  others: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  othersText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  root: { flex: 1 },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.75)" },
  avoid: { flex: 1, justifyContent: "flex-end" },
  sheet: { maxHeight: "92%", borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, paddingTop: 24, paddingHorizontal: 24 },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 2, marginBottom: 20 },
  title: { fontFamily: pwaBarlow[800], fontSize: 22, lineHeight: 33, letterSpacing: -0.33, marginBottom: 4 },
  subtitle: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19.5, marginBottom: 20 },
  form: { flexGrow: 0 },
  formContent: { gap: 16 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 6 },
  optional: { fontFamily: fonts.dmSans[400], fontSize: 12, textTransform: "none", opacity: 0.6 },
  input: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, fontFamily: fonts.dmSans[400], fontSize: 14 },
  picker: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  pickerText: { fontFamily: fonts.dmSans[400], fontSize: 14 },
  options: { alignSelf: "flex-start", flexDirection: "row", alignItems: "center", gap: 6 },
  optionsText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  rows: { gap: 8 },
  activePlan: { gap: 8, marginBottom: 8 },
  activeName: { marginBottom: 0 },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 12, borderWidth: 1 },
  flex: { flex: 1 },
  rowLabel: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  rowDetail: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  rowArrow: { transform: [{ rotate: "-90deg" }] },
});
