import { useRouter } from "expo-router";
import { useCallback, useState, type ReactNode } from "react";
import { Keyboard, Pressable, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createPlan, getPlan, getProfile, listAllPlans, startPlanVersion, updatePlan } from "@/db/repositories";
import { randomUUID } from "expo-crypto";
import { dayRowName, ownProgramNames, programChoice } from "@/domain/planDays";
import type { Db } from "@/db/types";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { PLAN_FULL, planMuscleLoad } from "@/domain/muscleLoad";
import { supersetCandidates, supersetRole } from "@/domain/superset";
import { SupersetPill, useFrameStyle } from "@/features/workouts/SupersetFrame";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { MAX_PLAN_EXERCISES, planDraftError } from "@/domain/planDraft";
import { AUDIENCE_FILTERS } from "@/domain/planList";
import { ValidationError } from "@/domain/validation";
import { useExercises } from "@/features/workouts/queries";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import {
  Button,
  FilterChip,
  FormField,
  Icon,
  IconButton,
  Modal,
  MuscleMapToggle,
  Switch,
  TextField,
  useBarClearance,
  useFormDirty,
  useLeaveGuard,
} from "@/ui";
import {
  MAX_ALTERNATIVES,
  clearDraft,
  draftAlternatives,
  draftGroups,
  draftSupersetGroups,
  draftWithAlternatives,
  ensureDraft,
  linkDraftWith,
  moveDraftItem,
  normalizeDraft,
  removeAlternativeFromDraft,
  unlinkDraftSuperset,
  updateDraft,
  usePlanDraft,
} from "./draftStore";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { PlanVersionsModal } from "./PlanVersionsModal";
import { ReorderList, ROW_HEIGHT } from "./ReorderList";
import { HIT_SLOP } from "@/ui/touch";

/** What the form edits, for the unsaved-changes check: order, alternatives and superset pairs of the exercises count. */
function planFormValues(d: ReturnType<typeof draftWithAlternatives>) {
  return {
    programName: d.programName?.trim() ?? "",
    name: d.name,
    shortName: d.shortName,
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
 * One row slot of the plan list. The two slots of a superset pair (#341) are drawn as one accent frame: "top" and
 * "bottom" halves (the top one reaches over the gap between the slots), with the pills on the top edge.
 */
function FrameSegment({
  part,
  testID,
  onUnlink,
  children,
}: {
  part: "top" | "bottom" | null;
  testID: string;
  onUnlink: () => void;
  children: ReactNode;
}) {
  const frame = useFrameStyle(part ?? "all");
  if (!part) return <View style={styles.slot}>{children}</View>;
  return (
    <View testID={testID} style={[part === "top" ? styles.frameTop : styles.frameBottom, frame]}>
      {part === "top" ? (
        <>
          <View style={styles.pillLeft}>
            <SupersetPill label="⇄ SUPERSERIA" />
          </View>
          <View style={styles.pillRight}>
            <SupersetPill
              label="Rozłącz"
              accessibilityLabel="Rozłącz superserię"
              testID={`plan-superset-unlink-${testID.replace("plan-superset-frame-", "")}`}
              onPress={onUnlink}
            />
          </View>
        </>
      ) : null}
      {children}
    </View>
  );
}

/** PWA PlanFormScreen: create (no `editId`) or edit a plan. The unsaved form lives in `draftStore`. */
export function PlanFormScreen({ editId, programName: newDayOf }: { editId?: string; programName?: string }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const act = useAction();
  const editing = editId !== undefined;
  const key = editId ?? "new";
  const plan = useDbQuery(useCallback((db: Db) => (editId ? getPlan(db, editId) : null), [editId]));
  const isAdmin = useDbQuery(useCallback((db: Db) => getProfile(db)?.isAdmin ?? false, []));
  const exercises = useExercises();
  const byId = new Map(exercises.map((e) => [e.id, e]));
  useState(() => ensureDraft(key, () => ({ ...draftWithAlternatives(plan), ...(newDayOf && { programName: newDayOf }) })));
  const draft = usePlanDraft(key);
  const { userId } = useDb();
  const allPlans = useDbQuery(useCallback((db: Db) => listAllPlans(db), []));
  const ownPlans = allPlans.filter((p) => p.creatorUserId === (draft.isGlobal ? null : userId));
  // Plan with days (ADR 065): with a plan name this one is its day; the id of a new plan is fixed when the form opens.
  const [newProgramId] = useState(() => randomUUID());
  const choice = programChoice(ownPlans, draft.programName ?? "", editId ?? null, () => newProgramId);
  const fullName = choice ? dayRowName(choice.programName, draft.name) : draft.name;
  const programNames = ownProgramNames(ownPlans);
  const set = (patch: Partial<typeof draft>) => updateDraft(key, (d) => ({ ...d, ...patch }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The exercise whose "⋯" menu is open, and the one a superset partner is being picked for (ADR 051). */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const [history, setHistory] = useState(false);
  const [newVersionOpen, setNewVersionOpen] = useState(false);

  // Compared with the saved plan (or an empty one), not with the draft that came back from the picker.
  const { isDirty, markSaved, dirtyRef } = useFormDirty(
    planFormValues(draftWithAlternatives(plan)),
    planFormValues(draft),
  );
  // The draft goes when the screen is left, so "Zostań" in the unsaved-changes question keeps it.
  useLeaveGuard(dirtyRef, isDirty, clearDraft);

  const back = () => {
    if (!dirtyRef.current) clearDraft();
    if (router.canGoBack()) router.back();
    else router.replace("/plans");
  };
  if (editing && !plan) return null;
  // A day of a plan with days is versioned with its plan on "Edytuj plan" (ADR 069).
  const ownVersions = editing && !plan?.programId;

  const submit = () => {
    Keyboard.dismiss();
    const creators = new Map(exercises.map((e) => [e.id, e.creatorUserId]));
    const invalid = (choice && !draft.name.trim() ? "Podaj nazwę dnia" : null) ?? planDraftError({ ...draft, name: fullName }, (id) => creators.get(id));
    if (invalid) return setError(invalid);
    setBusy(true);
    setError(null);
    try {
      const days = choice
        ? { programId: choice.programId, programName: choice.programName, dayName: draft.name.trim(), dayOrder: choice.dayOrder }
        : plan?.programId
          ? { programId: null, programName: null, dayName: null, dayOrder: null }
          : {};
      const base = {
        ...days,
        name: fullName.trim(),
        shortName: draft.shortName.trim() || null,
        exerciseIds: draft.items.map((i) => i.exerciseId),
        alternatives: draftAlternatives(draft),
        supersetGroups: draftSupersetGroups(draft), // only valid pairs in the saved order (#341)
        isPublic: draft.isGlobal ? true : draft.isPublic,
        audience: draft.audience, // "Dla kogo" (ADR 060)
      };
      if (plan) {
        // The server forces a plan public whenever `isGlobal` is sent, so only send it when the admin changed it.
        const globalChanged = isAdmin && draft.isGlobal !== (plan.creatorUserId === null);
        act((ctx) =>
          updatePlan(ctx, plan.id, { ...base, ...(globalChanged && { isGlobal: draft.isGlobal }) }),
        );
      } else {
        act((ctx) => createPlan(ctx, { ...base, isGlobal: isAdmin ? draft.isGlobal : undefined }));
      }
      markSaved();
      back();
    } catch (e) {
      setBusy(false);
      setError(e instanceof ValidationError ? e.message : "Błąd zapisu planu");
    }
  };

  const openPicker = () => router.push({ pathname: "/exercise-picker", params: { planKey: key } });
  const openAlternativePicker = (alternativeFor: string) =>
    router.push({ pathname: "/exercise-picker", params: { planKey: key, alternativeFor } });
  const role = draft.items.map((_, n) => supersetRole(draft.items, n));
  const move = (from: number, to: number) => moveDraftItem(key, from, to);
  // A pair is one drag block: both rows share the index of the first one.
  const blockStart = role.map((r, n) => (r === "second" ? n - 1 : n));
  const menuIndex = menuFor ? draft.items.findIndex((i) => i.exerciseId === menuFor) : -1;
  const linkIndex = linkFor ? draft.items.findIndex((i) => i.exerciseId === linkFor) : -1;

  return (
    <>
      <KeyboardAwareScrollView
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
              {editing ? "Edycja" : "Nowy plan"}
            </Text>
            <Text
              accessibilityRole="header"
              style={[styles.title, display(900, true), { color: c.text }]}
            >
              {editing ? "Edytuj plan" : "Tworzenie planu"}
            </Text>
          </View>
          {ownVersions ? (
            <Button variant="ghost" testID="plan-versions-open" onPress={() => setHistory(true)}>
              Wersje
            </Button>
          ) : null}
          <Button variant="ghost" testID="plan-form-cancel" onPress={back}>
            Anuluj
          </Button>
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

        <FormField label="Plan z dniami" optional hint="Wpisz nazwę planu, a ten trening będzie jego dniem (np. FBW → Trening A, B, C)">
          <TextField
            testID="plan-program"
            value={draft.programName ?? ""}
            onChangeText={(programName) => set({ programName })}
            placeholder="np. FBW"
            maxLength={60}
            editable={!busy}
            style={styles.field}
          />
          {programNames.length > 0 ? (
            <View style={styles.programChips}>
              {programNames.map((n) => (
                <FilterChip key={n} testID={`plan-program-${n}`} label={n} isActive={choice?.programName === n} onPress={() => set({ programName: n })} />
              ))}
            </View>
          ) : null}
        </FormField>
        <FormField
          label={choice ? "Nazwa dnia" : "Nazwa planu"}
          hint={choice ? `Na liście: ${choice.programName} → ${draft.name.trim() || "…"}` : "Po niej rozpoznasz plan na liście planów"}
        >
          <TextField
            testID="plan-name"
            value={draft.name}
            onChangeText={(name) => set({ name })}
            placeholder={choice ? "np. Trening A, Nogi" : "np. Push – klatka, barki i triceps"}
            maxLength={choice ? 40 : 100}
            editable={!busy}
            style={styles.field}
          />
        </FormField>
        <FormField
          label="Skrót"
          optional
          hint="Tak nazwie się trening z tego planu. Bez skrótu: pełna nazwa"
        >
          <TextField
            testID="plan-short-name"
            value={draft.shortName}
            onChangeText={(shortName) => set({ shortName })}
            placeholder="np. Push"
            maxLength={50}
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


        <Text style={[styles.label, { color: c.textSub }]}>
          Ćwiczenia{" "}
          <Text testID="plan-count" style={[styles.count, { color: c.textMuted }]}>
            ({draft.items.length}/{MAX_PLAN_EXERCISES})
          </Text>
        </Text>

        <ReorderList
          items={draft.items}
          keyOf={(i) => i.exerciseId}
          onMove={move}
          blockStart={blockStart}
          renderRow={(item, index, handle) => (
            <FrameSegment
              part={role[index] === "first" ? "top" : role[index] === "second" ? "bottom" : null}
              testID={`plan-superset-frame-${item.exerciseId}`}
              onUnlink={() => unlinkDraftSuperset(key, index)}
            >
              <View
                testID={`plan-row-${item.exerciseId}`}
                accessible={false}
                accessibilityActions={[
                  { name: "decrement", label: "Przesuń wyżej" },
                  { name: "increment", label: "Przesuń niżej" },
                ]}
                onAccessibilityAction={(e) =>
                  move(index, index + (e.nativeEvent.actionName === "decrement" ? -1 : 1))
                }
                style={[styles.row, { backgroundColor: c.surface2, borderColor: c.border }]}
              >
                {handle(
                  <View
                    accessible
                    accessibilityLabel="Przeciągnij aby zmienić kolejność"
                    testID={`plan-row-handle-${item.exerciseId}`}
                    style={styles.grip}
                  >
                    <Icon name="grip" color={c.textMuted} />
                  </View>,
                )}
                <View style={styles.flex}>
                  <Text
                    numberOfLines={1}
                    style={[styles.rowName, display(700, true), { color: c.text }]}
                  >
                    {item.name}
                  </Text>
                  {item.muscleGroups.length > 0 ? (
                    <Text numberOfLines={1} style={[styles.rowGroups, { color: c.textMuted }]}>
                      {mainPartLabels(byId.get(item.exerciseId) ?? item).join(", ")}
                    </Text>
                  ) : null}
                </View>
                <IconButton
                  label="Więcej opcji"
                  variant="ghost"
                  size={32}
                  testID={`plan-row-more-${item.exerciseId}`}
                  onPress={() => setMenuFor(item.exerciseId)}
                >
                  <Icon name="more" size={16} color={c.textMuted} />
                </IconButton>
                <IconButton
                  label="Usuń ćwiczenie z planu"
                  variant="ghost"
                  size={32}
                  testID={`plan-row-remove-${item.exerciseId}`}
                  onPress={() =>
                    updateDraft(key, (d) =>
                      normalizeDraft({
                        ...d,
                        items: d.items.filter((i) => i.exerciseId !== item.exerciseId),
                      }),
                    )
                  }
                >
                  <Icon name="close" size={16} strokeWidth={2} color={c.textMuted} />
                </IconButton>
              </View>
              {/* One fixed-height line (ReorderList rows have a fixed height): a "lub <name>" chip per alternative. */}
              <View testID={`plan-alternatives-${item.exerciseId}`} style={styles.alts}>
                {(item.alternatives ?? []).map((a) => (
                  <View
                    key={a.id}
                    style={[styles.altChip, { backgroundColor: c.surface2, borderColor: c.border }]}
                  >
                    <Text style={[styles.altOr, { color: c.a2 }]}>lub</Text>
                    <Text numberOfLines={1} style={[styles.altName, { color: c.textSub }]}>
                      {a.name}
                    </Text>
                    <Pressable
                      hitSlop={HIT_SLOP}
                      accessibilityRole="button"
                      accessibilityLabel={`Usuń alternatywę ${a.name}`}
                      testID={`plan-alt-remove-${item.exerciseId}-${a.id}`}
                      onPress={() => removeAlternativeFromDraft(key, item.exerciseId, a.id)}
                    >
                      <Icon name="close" size={12} strokeWidth={2} color={c.textMuted} />
                    </Pressable>
                  </View>
                ))}
                {(item.alternatives?.length ?? 0) < MAX_ALTERNATIVES ? (
                  <Pressable
                    hitSlop={HIT_SLOP}
                    accessibilityRole="button"
                    testID={`plan-alt-add-${item.exerciseId}`}
                    onPress={() => openAlternativePicker(item.exerciseId)}
                  >
                    <Text style={[styles.altAdd, { color: c.a2 }]}>+ Alternatywa</Text>
                  </Pressable>
                ) : null}
              </View>
            </FrameSegment>
          )}
        />

        {draft.items.length < MAX_PLAN_EXERCISES ? (
          <Pressable
            accessibilityRole="button"
            testID="plan-add-exercise"
            onPress={openPicker}
            style={[styles.add, { borderColor: c.borderMed }]}
          >
            <Icon name="plusLines" size={16} strokeWidth={2.5} color={c.textMuted} />
            <Text style={[styles.addText, { color: c.textMuted }]}>Dodaj ćwiczenie</Text>
          </Pressable>
        ) : null}

        <View style={styles.muscles}>
          <MuscleMapToggle
            load={planMuscleLoad(draft.items, exercises)}
            full={PLAN_FULL}
            hint="Ćwiczenia na partię; poboczna liczy się jako pół."
            gender={loadBodyGender()}
          />
        </View>

        <Button
          testID="plan-submit"
          size="lg"
          fullWidth
          loading={busy}
          disabled={!isDirty}
          loadingText="Zapisywanie..."
          onPress={submit}
          style={styles.submit}
        >
          {editing ? "Zapisz zmiany" : "Zapisz plan"}
        </Button>
      </KeyboardAwareScrollView>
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
      <Modal isOpen={menuIndex >= 0} onClose={() => setMenuFor(null)} title={draft.items[menuIndex]?.name ?? ""} maxWidth="sm">
        <View testID="plan-row-menu" style={styles.menu}>
          {role[menuIndex] ? (
            <Button
              fullWidth
              size="lg"
              variant="secondary"
              testID={`plan-row-superset-unlink-${menuFor}`}
              onPress={() => {
                unlinkDraftSuperset(key, menuIndex);
                setMenuFor(null);
              }}
            >
              Rozłącz superserię
            </Button>
          ) : supersetCandidates(draft.items, menuIndex).length > 0 ? (
            <Button
              fullWidth
              size="lg"
              variant="secondary"
              testID={`plan-row-superset-link-${menuFor}`}
              onPress={() => {
                setLinkFor(menuFor);
                setMenuFor(null);
              }}
            >
              ⇄ Połącz w superserię
            </Button>
          ) : (
            <Text style={[styles.menuHint, { color: c.textMuted }]}>Dodaj drugie ćwiczenie, żeby połączyć je w superserię.</Text>
          )}
          <Button fullWidth size="lg" variant="ghost" testID="plan-row-menu-cancel" onPress={() => setMenuFor(null)}>
            Anuluj
          </Button>
        </View>
      </Modal>
      <Modal isOpen={linkIndex >= 0} onClose={() => setLinkFor(null)} title="Superseria" maxWidth="sm">
        <View testID="plan-superset-dialog" style={styles.menu}>
          <Text style={[styles.menuHint, { color: c.textSub }]}>{`Z czym połączyć ${draft.items[linkIndex]?.name ?? ""}?`}</Text>
          {supersetCandidates(draft.items, linkIndex).map((n) => (
            <Button
              key={draft.items[n]!.exerciseId}
              fullWidth
              size="lg"
              variant="secondary"
              testID={`plan-superset-pick-${draft.items[n]!.exerciseId}`}
              onPress={() => {
                linkDraftWith(key, linkIndex, n);
                setLinkFor(null);
              }}
            >
              {draft.items[n]!.name}
            </Button>
          ))}
          <Button fullWidth size="lg" variant="ghost" testID="plan-superset-cancel" onPress={() => setLinkFor(null)}>
            Anuluj
          </Button>
        </View>
      </Modal>
      {history && editId ? (
        <PlanVersionsModal planId={editId} onClose={() => setHistory(false)} />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  programChips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 8 },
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
  link: { fontFamily: fonts.dmSans[500], fontSize: 14, lineHeight: 21 },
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
  muscles: { marginTop: 16 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  label: {
    fontFamily: fonts.dmSans[700],
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 8,
  },
  count: { fontFamily: fonts.dmSans[400], textTransform: "none" },
  menu: { gap: 10 },
  menuHint: { fontFamily: fonts.dmSans[500], fontSize: 14, lineHeight: 21 },
  frameTop: { height: ROW_HEIGHT, paddingHorizontal: 8, paddingTop: 12 },
  frameBottom: { height: ROW_HEIGHT - 8, paddingHorizontal: 8 },
  pillLeft: { position: "absolute", top: -9, left: 14, zIndex: 2 },
  pillRight: { position: "absolute", top: -9, right: 14, zIndex: 2 },
  slot: { height: ROW_HEIGHT - 8 },
  alts: {
    height: 34,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingLeft: 54,
    paddingRight: 8,
    overflow: "hidden",
  },
  altOr: { fontFamily: fonts.dmSans[700], fontSize: 12 },
  altChip: {
    flexShrink: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  altName: { flexShrink: 1, fontFamily: fonts.dmSans[500], fontSize: 12 },
  altAdd: { fontFamily: fonts.dmSans[700], fontSize: 12 },
  row: {
    height: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 14,
  },
  grip: { width: 28, height: 44, alignItems: "center", justifyContent: "center" },
  rowName: { fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 18 },
  rowGroups: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  add: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    marginTop: 0,
  },
  addText: { fontFamily: fonts.dmSans[500], fontSize: 14 },
  submit: { marginTop: 24 },
});
