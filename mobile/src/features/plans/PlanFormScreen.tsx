import { useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState, type ComponentRef } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createPlan, getPlan, getProfile, listAllPlans, startPlanVersion, updatePlan } from "@/db/repositories";
import { dayRowName } from "@/domain/planDays";
import type { Db } from "@/db/types";
import { samePlan } from "@/domain/planChanged";
import type { WorkoutPlan } from "@/domain/types";
import { planDraftError } from "@/domain/planDraft";
import { AUDIENCE_FILTERS } from "@/domain/planList";
import { ValidationError } from "@/domain/validation";
import { useExercises } from "@/features/workouts/queries";
import { useAction, useDb, useDbQuery, useSyncRequest } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import {
  Button,
  FilterChip,
  FormField,
  Icon,
  IconButton,
  Switch,
  TextField,
  tourTarget,
  useBarClearance,
  useFormDirty,
  useLeaveGuard,
  useTourReveal,
} from "@/ui";
import {
  clearDraft,
  draftAlternatives,
  draftGroups,
  draftSupersetGroups,
  draftWithAlternatives,
  ensureDraft,
  getDraftBase,
  setDraft,
  updateDraft,
  usePlanDraft,
} from "./draftStore";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { PlanChangedModal } from "./PlanChangedModal";
import { PlanItemsEditor } from "./PlanItemsEditor";
import { PlanVersionsModal } from "./PlanVersionsModal";

/** What the form edits, for the unsaved-changes check: order, alternatives and superset pairs of the exercises count. */
function planFormValues(d: ReturnType<typeof draftWithAlternatives>) {
  return {
    name: d.name,
    isPublic: d.isPublic,
    isGlobal: d.isGlobal,
    audience: d.audience,
    items: d.items.map((i, n) => ({
      id: i.exerciseId,
      alternatives: (i.alternatives ?? []).map((a) => a.id),
      superset: draftGroups(d)[n],
    })),
  };
}

/**
 * PWA PlanFormScreen: create (no `editId`) or edit a plan. The unsaved form lives in `draftStore`. A day of a plan with
 * days (ADR 070) is created only from "Edytuj plan": `newDayOf` names the plan; editing a day keeps it in its plan.
 */
export function PlanFormScreen({ editId, newDayOf }: { editId?: string; newDayOf?: { programId: string; programName: string } }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const scroll = useRef<ComponentRef<typeof KeyboardAwareScrollView>>(null);
  useTourReveal("save", () => scroll.current?.scrollToEnd());
  const router = useRouter();
  const act = useAction();
  const editing = editId !== undefined;
  const key = editId ?? "new";
  const plan = useDbQuery(useCallback((db: Db) => (editId ? getPlan(db, editId) : null), [editId]));
  const isAdmin = useDbQuery(useCallback((db: Db) => getProfile(db)?.isAdmin ?? false, []));
  const exercises = useExercises();
  useState(() => ensureDraft(key, () => draftWithAlternatives(plan), plan));
  const draft = usePlanDraft(key);
  const base = getDraftBase(key) ?? plan;
  const [changedTo, setChangedTo] = useState<WorkoutPlan | null>(null);
  // A change made elsewhere comes while the form is open, not only after the save (ADR 182).
  const requestSync = useSyncRequest();
  useEffect(() => {
    if (editing) requestSync("manual");
  }, [editing, requestSync]);
  const { db, userId } = useDb();
  const allPlans = useDbQuery(useCallback((db: Db) => listAllPlans(db), []));
  const ownPlans = allPlans.filter((p) => p.creatorUserId === (draft.isGlobal ? null : userId));
  // The plan this one is a day of (ADR 065, ADR 070): a new day of `newDayOf`, or the edited day's own plan.
  const program = newDayOf ?? (plan?.programId && plan.programName ? { programId: plan.programId, programName: plan.programName } : null);
  const fullName = program ? dayRowName(program.programName, draft.name) : draft.name;
  const set = (patch: Partial<typeof draft>) => updateDraft(key, (d) => ({ ...d, ...patch }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [newVersionOpen, setNewVersionOpen] = useState(false);

  // Compared with the saved plan (or an empty one), not with the draft that came back from the picker.
  const { isDirty, markSaved, dirtyRef } = useFormDirty(
    planFormValues(draftWithAlternatives(base)),
    planFormValues(draft),
  );
  // The draft goes when the screen is left, so "Zostań" in the unsaved-changes question keeps it.
  useLeaveGuard(dirtyRef, isDirty, { onLeave: clearDraft, save: () => save() });

  const back = () => {
    if (!dirtyRef.current) clearDraft();
    if (router.canGoBack()) router.back();
    else router.replace("/plans");
  };
  if (editing && !plan) return null;
  // A day of a plan with days is versioned with its plan on "Edytuj plan" (ADR 069).
  const ownVersions = editing && !plan?.programId;

  /** False = not saved, the error is shown. */
  const save = (from = base): boolean => {
    Keyboard.dismiss();
    const creators = new Map(exercises.map((e) => [e.id, e.creatorUserId]));
    const sameName = program ? ownPlans.find((p) => p.id !== editId && p.name === fullName.trim()) : undefined;
    const nameTaken = sameName ? (sameName.programId === program?.programId ? "Dwa dni mają tę samą nazwę" : "Masz już plan o tej nazwie") : null;
    const invalid =
      (program && !draft.name.trim() ? "Podaj nazwę dnia" : null) ?? nameTaken ?? planDraftError({ ...draft, name: fullName }, (id) => creators.get(id));
    if (invalid) {
      setError(invalid);
      return false;
    }
    const now = editId ? getPlan(db, editId) : null; // read now: a sync may have changed it a moment ago
    if (now && from && !samePlan(from, now)) {
      setChangedTo(now);
      return false;
    }
    setBusy(true);
    setError(null);
    try {
      // A new day goes last in its plan; an edited day keeps its plan and order and only gets the new day name.
      const nextOrder = () => Math.max(-1, ...ownPlans.filter((p) => p.programId === newDayOf!.programId).map((p) => p.dayOrder ?? 0)) + 1;
      const days = newDayOf
        ? { ...newDayOf, dayName: draft.name.trim(), dayOrder: nextOrder() }
        : program
          ? { dayName: draft.name.trim() }
          : {};
      const base = {
        ...days,
        name: fullName.trim(),
        exerciseIds: draft.items.map((i) => i.exerciseId),
        alternatives: draftAlternatives(draft),
        supersetGroups: draftSupersetGroups(draft), // only valid pairs in the saved order (#341)
        isPublic: draft.isGlobal ? true : draft.isPublic,
        audience: draft.audience, // "Dla kogo" (ADR 060)
      };
      if (plan) {
        // Servers before 2027-01 forced a plan public whenever `isGlobal` was sent, so only send it when the admin changed it.
        const globalChanged = isAdmin && draft.isGlobal !== (plan.creatorUserId === null);
        act((ctx) =>
          updatePlan(ctx, plan.id, { ...base, ...(globalChanged && { isGlobal: draft.isGlobal }) }),
        );
      } else {
        act((ctx) => createPlan(ctx, { ...base, isGlobal: isAdmin ? draft.isGlobal : undefined }));
      }
      markSaved();
      return true;
    } catch (e) {
      setBusy(false);
      setError(e instanceof ValidationError ? e.message : "Nie udało się zapisać planu");
      return false;
    }
  };
  const submit = (from = base) => {
    if (save(from)) back();
  };

  const openPicker = () => router.push({ pathname: "/exercise-picker", params: { planKey: key } });
  const openAlternativePicker = (alternativeFor: string) =>
    router.push({ pathname: "/exercise-picker", params: { planKey: key, alternativeFor } });

  return (
    <>
      <KeyboardAwareScrollView
        ref={scroll}
        bottomOffset={120} // keeps the submit button under the focused field in view
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 20, paddingBottom: clearance },
        ]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <IconButton label="Wróć" size={38} testID="plan-form-back" onPress={back}>
            <Icon name="chevronLeft" size={18} strokeWidth={2} color={c.text} />
          </IconButton>
          <View style={styles.flex}>
            <Text style={[styles.overline, { color: c.textMuted }]}>
              {program ? program.programName : editing ? "Edycja" : "Nowy plan"}
            </Text>
            <Text
              accessibilityRole="header"
              style={[styles.title, display(900, true), { color: c.text }]}
            >
              {program ? (editing ? "Edytuj dzień" : "Nowy dzień") : editing ? "Edytuj plan" : "Tworzenie planu"}
            </Text>
          </View>
          {ownVersions ? (
            <Button variant="ghost" testID="plan-versions-open" onPress={() => setHistory(true)}>
              Wersje
            </Button>
          ) : null}
          {/* Next to "Wersje" there is no room for it on a phone; the back arrow does the same. */}
          {ownVersions ? null : (
            <Button variant="ghost" testID="plan-form-cancel" onPress={back}>
              Anuluj
            </Button>
          )}
        </View>

        {ownVersions ? (
          <View style={styles.versionRow}>
            <Text testID="plan-form-version" style={[styles.versionText, display(700), { color: c.text }]}>
              Wersja {plan?.currentVersion ?? 1}
            </Text>
            <Button variant="secondary" testID="plan-new-version-open" disabled={isDirty} onPress={() => setNewVersionOpen(true)}>
              Utwórz nową wersję
            </Button>
            {isDirty ? <Text style={[styles.versionHint, { color: c.textMuted }]}>Najpierw zapisz zmiany</Text> : null}
          </View>
        ) : null}

        {error ? (
          <View style={[styles.error, { borderColor: "rgba(239,68,68,0.25)" }]}>
            <Text testID="plan-error" style={[styles.errorText, { color: c.error }]}>
              {error}
            </Text>
          </View>
        ) : null}

        <FormField
          label={program ? "Nazwa dnia" : "Nazwa planu"}
          hint={program ? `Na liście: ${program.programName} → ${draft.name.trim() || "…"}` : "Tak znajdziesz plan na liście"}
        >
          <TextField
            testID="plan-name"
            value={draft.name}
            onChangeText={(name) => set({ name })}
            placeholder={program ? "np. Trening A, Nogi" : "np. Push: klatka, barki i triceps"}
            maxLength={program ? 40 : 100}
            editable={!busy}
            style={styles.field}
          />
        </FormField>

        <View style={{ marginBottom: 20 }} accessibilityLabel="Dla kogo">
          <Text style={[styles.label, { color: c.textSub }]}>Dla kogo</Text>
          <View style={styles.chips}>
            {AUDIENCE_FILTERS.flatMap(([value, label]) =>
              value === "all"
                ? []
                : [<FilterChip key={value} testID={`plan-audience-${value}`} label={label} isActive={draft.audience === value} onPress={() => set({ audience: value })} />],
            )}
          </View>
        </View>

        {isAdmin ? (
          <View style={[styles.switch, { marginBottom: 20 }]}>
            <Switch
              testID="plan-global"
              checked={draft.isGlobal}
              onChange={(isGlobal) => set({ isGlobal })}
              disabled={busy}
              variant="admin"
              badge="ADMIN"
              label="Globalny plan treningowy"
              description="Widoczny dla wszystkich użytkowników w zakładce „Gotowe”"
            />
          </View>
        ) : null}


        <PlanItemsEditor
          items={draft.items}
          onChange={(change) => updateDraft(key, (d) => ({ ...d, items: change(d.items) }))}
          exercises={exercises}
          onAdd={openPicker}
          onAddAlternative={openAlternativePicker}
        />

        <View {...tourTarget("save")} style={styles.submit}>
          <Button
            testID="plan-submit"
            size="lg"
            fullWidth
            loading={busy}
            disabled={!isDirty}
            loadingText="Zapisywanie…"
            onPress={() => submit()}
          >
            {editing ? "Zapisz zmiany" : program ? "Zapisz dzień" : "Zapisz plan"}
          </Button>
        </View>
      </KeyboardAwareScrollView>
      <PlanChangedModal
        now={changedTo}
        base={base}
        mine={draft}
        onClose={() => setChangedTo(null)}
        onLoadNew={() => {
          setChangedTo(null);
          setDraft(key, draftWithAlternatives(changedTo), changedTo);
        }}
        onSaveMine={() => {
          setChangedTo(null);
          setDraft(key, draft, changedTo);
          submit(changedTo);
        }}
      />
      <NewVersionConfirm
        isOpen={newVersionOpen && editing}
        onClose={() => setNewVersionOpen(false)}
        onConfirm={() => {
          setNewVersionOpen(false);
          try {
            act((ctx) => startPlanVersion(ctx, editId!));
          } catch (e) {
            setError(e instanceof ValidationError ? e.message : "Nie udało się utworzyć nowej wersji");
          }
        }}
      />
      {history && editId ? (
        <PlanVersionsModal planId={editId} onClose={() => setHistory(false)} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  flex: { flex: 1, minWidth: 0 },
  versionRow: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 },
  versionText: { fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 22 },
  versionHint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  overline: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
  },
  title: {
    fontFamily: pwaBarlow[900],
    fontSize: 28,
    lineHeight: 28,
    letterSpacing: -0.56,
    marginTop: 2,
  },
  error: {
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: "rgba(239,68,68,0.12)",
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  errorText: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19.5 },
  field: { borderWidth: 1.5, fontSize: 14 },
  switch: { marginBottom: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 8,
  },
  submit: { marginTop: 24 },
});
