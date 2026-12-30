import DateTimePicker, { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import { useRouter } from "expo-router";
import { useCallback, useMemo, useState, type ReactNode } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardAvoidingView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createWorkout, getDefaultGym, getProfile, listPlans, listWorkouts } from "@/db/repositories";
import type { Db } from "@/db/types";
import { activeGroup } from "@/domain/planDays";
import { otherWorkouts } from "@/domain/planShelf";
import { GymField } from "@/features/gyms/GymField";
import type { GymChoice } from "@/features/gyms/GymPicker";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { Button, confirmDiscard, Icon, Invite, showToast, TextField } from "@/ui";
import type { WorkoutPlan } from "@/domain/types";
import { HIT_SLOP } from "@/ui/touch";
import { nextWorkoutName, planLabel, startPlans, workoutDateIso } from "./newWorkout";
import { usePlansForNewWorkout } from "./queries";
import { copyBuiltInPlan, startFromPlan } from "./startFromPlan";
import { OtherWorkouts, StartRow } from "./OtherWorkouts";
import { PlanMatchCard } from "./PlanMatchCard";
import { TodayPlan } from "./TodayPlan";
import { canMatchPlan } from "@/domain/planMatch";
import { Row, SettingsSection } from "@/features/settings/SettingsRow";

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
  // The active plan comes first, as on Start (ADR 073, 076); the rest without its days.
  const activeKey = useDbQuery(useCallback((db: Db) => getProfile(db)?.activePlanKey ?? null, []));
  const ownPlans = useMemo(() => plans.filter((p) => p.creatorUserId === userId), [plans, userId]);
  const active = useMemo(() => activeGroup(ownPlans, activeKey), [ownPlans, activeKey]);
  const workouts = useDbQuery(useCallback((db: Db) => (activeKey ? listWorkouts(db, { status: "COMPLETED" }) : []), [activeKey]));
  const otherRows = useMemo(() => (active ? otherWorkouts(ownPlans, active.key, workouts) : []), [ownPlans, active, workouts]);
  const { favorites, others } = useMemo(() => {
    const rest = startPlans(plans.filter((p) => !active?.days.includes(p) && !otherRows.some((r) => r.day.id === p.id)), userId);
    // Under an active plan "Inne treningi" holds the favourites (ADR 130); what is not there folds away.
    return active ? { favorites: [], others: [...rest.favorites, ...rest.others] } : rest;
  }, [plans, active, otherRows, userId]);
  const [showOthers, setShowOthers] = useState(false);
  /** "Dobierz plan": the survey of Start in this sheet. */
  const [matching, setMatching] = useState(false);
  const builtin = useDbQuery(useCallback((db: Db) => listPlans(db, "builtin", ""), []));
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
      const data = { workoutDate: workoutDateIso(day), workoutName: nextWorkoutName(name, plan) || undefined, gymName: gym.gymName || undefined, gymId: gym.gymId };
      const w = act((ctx) => (plan ? startFromPlan(ctx, plan, data) : createWorkout(ctx, data)));
      router.replace({ pathname: "/workout/[id]", params: { id: w.id } });
    } catch {
      showToast("Nie udało się utworzyć treningu");
      setBusy(false);
    }
  };

  const noPlans = !active && favorites.length + others.length === 0;
  const matchable = canMatchPlan(builtin);
  // The chosen plan is active now, so the sheet shows its first day, ready to start.
  const choosePlan = (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => {
    try {
      act((ctx) => copyBuiltInPlan(ctx, firstDay, fitted));
      setMatching(false);
    } catch {
      showToast("Nie udało się zapisać planu. Spróbuj ponownie.");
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
          <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>{matching ? "Dobierz plan" : "Nowy trening"}</Text>

          <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} style={styles.form} contentContainerStyle={styles.formContent}>
            {matching ? (
              <PlanMatchCard plans={builtin} onChoose={choosePlan} onOpenPlans={() => router.dismissTo("/plans")} onClose={() => setMatching(false)} />
            ) : (
            <>
            {active ? (
              <View testID="sheet-active-plan">
                <TodayPlan group={active} workouts={workouts} disabled={busy} testIDPrefix="plan-option" onStart={start} />
              </View>
            ) : null}
            <OtherWorkouts rows={otherRows} disabled={busy} testIDPrefix="plan-option" onStart={start} />
            {noPlans && matchable ? (
              <Invite photo="squat" title="Dobierzemy Ci plan" text="7 krótkich pytań i wiesz, co dziś ćwiczyć.">
                <Button size="lg" fullWidth testID="workout-match" onPress={() => setMatching(true)}>
                  Dobierz plan
                </Button>
              </Invite>
            ) : null}
            {noPlans ? (
              <SettingsSection>
                <Row icon={<Icon name="plans" size={19} color={c.textSub} />} label="Wybierz gotowy plan" desc="FBW, góra/dół i inne" testID="workout-open-plans" onPress={() => router.dismissTo("/plans")} />
                <Row icon={<Icon name="dumbbell" size={19} color={c.textSub} />} label="Trenuj bez planu" desc="Ćwiczenia dodasz w trakcie" testID="workout-submit" onPress={() => start()} />
              </SettingsSection>
            ) : (
              <View style={styles.rows}>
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
                <StartRow testID="workout-submit" label="Trenuj bez planu" subLabel="Ćwiczenia dodasz w trakcie" disabled={busy} onPress={() => start()} />
              </View>
            )}
            {/* What applies to whichever start is tapped, said out loud (ADR 141). */}
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: showOptions }} testID="workout-options" onPress={() => setShowOptions((v) => !v)} style={styles.where}>
              <Icon name="pin" size={16} color={c.textSub} />
              <Text numberOfLines={1} style={[styles.whereText, { color: c.textSub }]}>{`${day.getTime() === startDay ? "Dziś" : longDate(day)}, ${gym.gymName || "bez siłowni"}`}</Text>
              <Text style={[styles.change, { color: c.a2 }]}>{showOptions ? "Zwiń" : "Zmień"}</Text>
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
            </>
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </View>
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
  title: { fontFamily: pwaBarlow[800], fontSize: 22, lineHeight: 33, letterSpacing: -0.33, marginBottom: 16 },
  form: { flexGrow: 0 },
  formContent: { gap: 16 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 6 },
  optional: { fontFamily: fonts.dmSans[400], fontSize: 12, textTransform: "none", opacity: 0.6 },
  input: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, fontFamily: fonts.dmSans[400], fontSize: 14 },
  picker: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  pickerText: { fontFamily: fonts.dmSans[400], fontSize: 14 },
  rows: { gap: 8 },
  where: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 4 },
  whereText: { flex: 1, minWidth: 0, fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20 },
  change: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
});
