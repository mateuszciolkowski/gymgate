import { useIsFocused, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { deletePlan, listAllPlans, startPlanVersion, updatePlan } from "@/db/repositories";
import type { Ctx, Db } from "@/db/types";
import { dayOrderChanges, dayTitle, groupPlanDays, newProgramError, programRename, programVersion, versionBumps } from "@/domain/planDays";
import { exerciseCountLabel } from "@/domain/planList";
import type { WorkoutPlan } from "@/domain/types";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, ConfirmModal, FormField, guardWrite, Icon, ScreenContainer, ScreenHeader, showToast, TextField, tourTarget, useBarClearance, useFormDirty, useLeaveGuard } from "@/ui";
import { UndoToast } from "@/features/workouts/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/useUndoableSetDelete";
import { clearDraft } from "./draftStore";
import { NewVersionConfirm } from "./NewVersionConfirm";
import { DayHistoryModal, ProgramVersionsModal } from "./ProgramVersionsModal";
import { ReorderList } from "./ReorderList";

/** One day row: the name line and the buttons (116) and the gap (8). */
const DAY_ROW_HEIGHT = 124;

/** Runs every write in one transaction (the repository calls nest as savepoints). */
const inOneTx = (ctx: Ctx, run: (ctx: Ctx) => void) => ctx.db.transaction((tx) => run({ ...ctx, db: tx as unknown as Db }));

/**
 * "Edytuj plan" (ADR 068): the plan's name, its days (order by drag, edit, extra, delete), a new day and deleting the
 * whole plan. `draftName` (ADR 070): a plan just named in "+ Nowy plan" with no day yet; nothing is saved until its
 * first day is, so leaving it leaves nothing behind.
 */
export function ProgramEditScreen({ programId, draftName }: { programId: string; draftName?: string }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const act = useAction();
  const { userId } = useDb();
  const clearance = useBarClearance();
  const own = useDbQuery(
    useCallback((db: Db) => listAllPlans(db).filter((p) => p.creatorUserId === userId), [userId]),
    useIsFocused(),
  );
  const allDays = groupPlanDays(own).find((g) => g.programId === programId)?.days ?? [];
  const { pending, request, undo } = useUndoableSetDelete((p) => guardWrite(() => act((ctx) => deletePlan(ctx, p.id))));
  const days = pending ? allDays.filter((d) => d.id !== pending.id) : allDays;
  const savedName = allDays[0]?.programName ?? draftName?.trim() ?? "";
  const [name, setName] = useState(savedName);
  const [nameError, setNameError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [newVersionOpen, setNewVersionOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const [historyOf, setHistoryOf] = useState<WorkoutPlan | null>(null);
  const version = programVersion(allDays);

  // The plan is gone (its last day deleted here or elsewhere): nothing left to edit. A draft has no days yet: it stays.
  const gone = allDays.length === 0;
  const [hadDays, setHadDays] = useState(!gone);
  if (!gone && !hadDays) setHadDays(true);
  const isDraft = gone && draftName !== undefined && !hadDays;
  useEffect(() => {
    if (gone && !isDraft) router.back();
  }, [gone, isDraft, router]);

  // The save button is at the bottom, so leaving with an unsaved name asks first (#330). A draft's name goes with its first day.
  const { isDirty, dirtyRef } = useFormDirty(gone ? "" : savedName, gone ? "" : name.trim());
  useLeaveGuard(dirtyRef, isDirty, { save: () => saveName() });

  const saveName = (): boolean => {
    if (isDraft) return true;
    const { error, changes } = programRename(allDays, name, own.map((p) => p.name));
    setNameError(error);
    if (error) {
      showToast(error); // the field may be scrolled away from the button
      return false;
    }
    return guardWrite(() => {
      act((ctx) => inOneTx(ctx, (tx) => {
        for (const ch of changes) updatePlan(tx, ch.id, { name: ch.name, programName: ch.programName });
      }));
      showToast("Zapisano nazwę planu");
      return true;
    }) ?? false;
  };
  // Drag and drop sets the days' order; only the days whose dayOrder changes are saved (ADR 067).
  const reorder = (from: number, to: number) => {
    const ids = days.map((d) => d.id);
    ids.splice(to, 0, ids.splice(from, 1)[0]!);
    guardWrite(() => act((ctx) => inOneTx(ctx, (tx) => {
      for (const ch of dayOrderChanges(days, ids)) updatePlan(tx, ch.id, { dayOrder: ch.dayOrder });
    })));
  };
  const openForm = (params: { id: string } | { programId: string; programName: string }) => {
    clearDraft();
    router.push({ pathname: "/plan-form", params });
  };
  /** "+ Dodaj dzień": a draft has no rows yet, so its name is checked here and saved with its first day (ADR 070). */
  const addDay = () => {
    const error = isDraft ? newProgramError(name, own) : null;
    setNameError(error);
    if (!error) openForm({ programId, programName: isDraft ? name.trim() : savedName });
  };
  // The whole plan moves to the next version (ADR 069): every day is raised to it, a day behind takes several steps.
  const newVersion = () => {
    setNewVersionOpen(false);
    guardWrite(() => {
      act((ctx) => inOneTx(ctx, (tx) => {
        for (const b of versionBumps(allDays, version + 1)) for (let n = 0; n < b.times; n++) startPlanVersion(tx, b.id);
      }));
      showToast(`Utworzono wersję ${version + 1}`);
    });
  };
  // Extra day (ADR 070): out of the rotation; a plain plan.update, no new version.
  const toggleOptional = (d: WorkoutPlan) => guardWrite(() => act((ctx) => updatePlan(ctx, d.id, { dayOptional: !d.dayOptional })));
  const deleteAll = () => {
    setConfirmDelete(false);
    undo(); // a day waiting for "Cofnij" goes with the rest
    guardWrite(() => act((ctx) => inOneTx(ctx, (tx) => {
      for (const d of allDays) deletePlan(tx, d.id);
    })));
  };

  return (
    <View style={styles.flex}>
      <ScreenContainer>
        <ScreenHeader label="Plany" title="Edytuj plan" onBack={() => router.back()} />
        <View style={styles.section}>
          <FormField label="Nazwa planu" error={nameError}>
            <TextField
              testID="program-name"
              value={name}
              onChangeText={(v) => {
                setName(v);
                setNameError(null);
              }}
              maxLength={60}
              returnKeyType="done"
              onSubmitEditing={saveName}
            />
          </FormField>
          {isDraft ? null : (
            <>
              <View style={styles.versionRow}>
                <Text testID="program-version" style={[styles.version, display(700), { color: c.text }]}>
                  Wersja {version}
                </Text>
                <Button testID="program-versions" variant="secondary" onPress={() => setVersionsOpen(true)}>
                  Wersje planu
                </Button>
              </View>
              <Button testID="program-new-version" variant="secondary" fullWidth onPress={() => setNewVersionOpen(true)}>
                Utwórz nową wersję planu
              </Button>
            </>
          )}
        </View>

        <Text accessibilityRole="header" style={[styles.sectionLabel, { color: c.textMuted }]}>
          Dni
        </Text>
        {days.length === 0 ? (
          <Text testID="program-days-empty" style={[styles.empty, { color: c.textMuted }]}>
            Plan nie ma jeszcze dni. Dodaj pierwszy dzień.
          </Text>
        ) : null}
        <ReorderList
          items={days}
          keyOf={(d) => d.id}
          rowHeight={DAY_ROW_HEIGHT}
          onMove={reorder}
          renderRow={(d: WorkoutPlan, index, handle) => (
            <View
              testID={`program-day-row-${d.id}`}
              accessible={false}
              style={[styles.dayRow, { backgroundColor: c.surface, borderColor: c.borderMed }]}
            >
              <View style={styles.dayTop}>
                {handle(
                  <View
                    accessible
                    accessibilityLabel="Przeciągnij aby zmienić kolejność"
                    testID={`program-day-handle-${d.id}`}
                    accessibilityActions={[
                      { name: "decrement", label: "Przesuń wyżej" },
                      { name: "increment", label: "Przesuń niżej" },
                    ]}
                    onAccessibilityAction={(e) => {
                      const to = index + (e.nativeEvent.actionName === "decrement" ? -1 : 1);
                      if (to >= 0 && to < days.length) reorder(index, to);
                    }}
                    style={styles.grip}
                  >
                    <Icon name="grip" color={c.textMuted} />
                  </View>,
                )}
                <View style={styles.flex}>
                  <Text numberOfLines={1} style={[styles.dayName, display(700, true), { color: c.text }]}>
                    {dayTitle(d)}
                  </Text>
                  <Text style={[styles.meta, { color: c.textMuted }]}>{exerciseCountLabel(d.items.length)}</Text>
                </View>
                <Button variant="ghost" testID={`program-day-history-${d.id}`} onPress={() => setHistoryOf(d)}>
                  Historia dnia
                </Button>
              </View>
              <View style={styles.dayActions}>
                <Button variant="secondary" testID={`program-day-edit-${d.id}`} onPress={() => openForm({ id: d.id })} style={styles.flex}>
                  Edytuj
                </Button>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Dzień dodatkowy (poza kolejnością)"
                  accessibilityState={{ selected: !!d.dayOptional }}
                  testID={`program-day-optional-${d.id}`}
                  onPress={() => toggleOptional(d)}
                  style={[styles.optional, d.dayOptional ? { backgroundColor: c.a1, borderColor: c.a1 } : { backgroundColor: c.surface2, borderColor: c.borderMed }]}
                >
                  <Text style={[styles.optionalText, { color: d.dayOptional ? c.onAccent : c.textSub }]}>Dodatkowy</Text>
                </Pressable>
                <Button variant="ghost" testID={`program-day-delete-${d.id}`} onPress={() => request({ id: d.id })} style={styles.flex}>
                  Usuń dzień
                </Button>
              </View>
            </View>
          )}
        />
        <View style={styles.section}>
          <View {...tourTarget("newday")}>
            <View {...tourTarget("another")}>
              <Button testID="program-add-day" variant="secondary" fullWidth onPress={addDay}>
                + Dodaj dzień
              </Button>
            </View>
          </View>
          {isDraft ? null : (
            <>
              <Button testID="program-name-save" size="lg" fullWidth disabled={!isDirty} onPress={saveName}>
                Zapisz zmiany
              </Button>
              <Button testID="program-delete" variant="danger" fullWidth onPress={() => setConfirmDelete(true)}>
                Usuń plan
              </Button>
            </>
          )}
        </View>
      </ScreenContainer>
      {pending ? <UndoToast message="Usunięto dzień" onUndo={undo} bottom={clearance + 8} /> : null}
      <NewVersionConfirm isOpen={newVersionOpen} onConfirm={newVersion} onClose={() => setNewVersionOpen(false)} />
      {versionsOpen ? <ProgramVersionsModal days={allDays} onClose={() => setVersionsOpen(false)} /> : null}
      {historyOf ? <DayHistoryModal day={historyOf} onClose={() => setHistoryOf(null)} /> : null}
      <ConfirmModal
        title="Usuń plan"
        message={confirmDelete ? `Usunąć plan „${savedName}” ze wszystkimi dniami?` : null}
        confirmLabel="Usuń plan"
        onConfirm={deleteAll}
        onClose={() => setConfirmDelete(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  section: { gap: 8, marginTop: 8, marginBottom: 20 },
  sectionLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 },
  dayRow: { height: DAY_ROW_HEIGHT - 8, justifyContent: "center", gap: 6, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1.5 },
  dayTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  grip: { width: 28, height: 44, alignItems: "center", justifyContent: "center" },
  dayName: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 21 },
  versionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, marginTop: 4 },
  version: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 22 },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  dayActions: { flexDirection: "row", gap: 8 },
  optional: { minHeight: 44, justifyContent: "center", paddingHorizontal: 10, borderRadius: 12, borderWidth: 1 },
  optionalText: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  empty: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginBottom: 12 },
});
