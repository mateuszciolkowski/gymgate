import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { PLAN_FULL, planMuscleLoad } from "@/domain/muscleLoad";
import { MAX_PLAN_EXERCISES, type PlanExerciseItem } from "@/domain/planDraft";
import { supersetCandidates, supersetRole } from "@/domain/superset";
import type { Exercise } from "@/domain/types";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { SupersetPill, useFrameStyle } from "@/features/workouts/SupersetFrame";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, Icon, IconButton, Modal, MuscleMapToggle, tourTarget } from "@/ui";
import { HIT_SLOP } from "@/ui/touch";
import { linkItems, MAX_ALTERNATIVES, moveItem, removeAlternative, removeItem, unlinkItems } from "./draftStore";
import { ReorderList, ROW_HEIGHT } from "./ReorderList";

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

interface Props {
  items: PlanExerciseItem[];
  onChange: (change: (items: PlanExerciseItem[]) => PlanExerciseItem[]) => void;
  /** For the body parts under the names and the muscle map. */
  exercises: ReadonlyArray<Pick<Exercise, "id" | "muscleGroups" | "primaryMuscleGroups" | "muscles" | "primaryMuscles">>;
  onAdd: () => void;
  onAddAlternative: (exerciseId: string) => void;
  /** "3 × 6-8" under a name; a tap opens its window. Only in the coach's editor (D-231). */
  sets?: { textOf: (exerciseId: string) => string | null; onEdit: (exerciseId: string) => void };
}

/** The exercises of one plan day: order, alternatives, supersets, muscle map. Shared by the plan form and the coach's editor (PWA PlanItemsEditor). */
export function PlanItemsEditor({ items, onChange, exercises, onAdd, onAddAlternative, sets }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const byId = new Map(exercises.map((e) => [e.id, e]));
  /** The exercise whose "⋯" menu is open, and the one a superset partner is being picked for (ADR 051). */
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [linkFor, setLinkFor] = useState<string | null>(null);
  const role = items.map((_, n) => supersetRole(items, n));
  const move = (from: number, to: number) => onChange((d) => moveItem(d, from, to));
  // A pair is one drag block: both rows share the index of the first one.
  const blockStart = role.map((r, n) => (r === "second" ? n - 1 : n));
  const menuIndex = menuFor ? items.findIndex((i) => i.exerciseId === menuFor) : -1;
  const linkIndex = linkFor ? items.findIndex((i) => i.exerciseId === linkFor) : -1;

  return (
    <>
      <Text style={[styles.label, { color: c.textSub }]}>
        Ćwiczenia{" "}
        <Text testID="plan-count" style={[styles.count, { color: c.textMuted }]}>
          ({items.length}/{MAX_PLAN_EXERCISES})
        </Text>
      </Text>

      <ReorderList
        items={items}
        keyOf={(i) => i.exerciseId}
        onMove={move}
        blockStart={blockStart}
        renderRow={(item, index, handle) => (
          <FrameSegment
            part={role[index] === "first" ? "top" : role[index] === "second" ? "bottom" : null}
            testID={`plan-superset-frame-${item.exerciseId}`}
            onUnlink={() => onChange((d) => unlinkItems(d, index))}
          >
            <View
              testID={`plan-row-${item.exerciseId}`}
              accessible={false}
              style={[styles.row, { backgroundColor: c.surface2, borderColor: c.border }]}
            >
              {handle(
                <View
                  accessible
                  accessibilityLabel="Przeciągnij aby zmienić kolejność"
                  accessibilityActions={[
                    { name: "decrement", label: "Przesuń wyżej" },
                    { name: "increment", label: "Przesuń niżej" },
                  ]}
                  onAccessibilityAction={(e) =>
                    move(index, index + (e.nativeEvent.actionName === "decrement" ? -1 : 1))
                  }
                  testID={`plan-row-handle-${item.exerciseId}`}
                  style={styles.grip}
                >
                  <Icon name="grip" color={c.textMuted} />
                </View>,
              )}
              <View style={styles.flex}>
                <Text
                  numberOfLines={2}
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
                onPress={() => onChange((d) => removeItem(d, item.exerciseId))}
              >
                <Icon name="close" size={16} strokeWidth={2} color={c.textMuted} />
              </IconButton>
            </View>
            {/* One fixed-height line (ReorderList rows have a fixed height): a "lub <name>" chip per alternative. */}
            <View testID={`plan-alternatives-${item.exerciseId}`} style={[styles.alts, sets && styles.altsWithSets]}>
              {sets?.textOf(item.exerciseId) ? (
                <Pressable
                  hitSlop={HIT_SLOP}
                  accessibilityRole="button"
                  accessibilityLabel={`Serie i powtórzenia: ${sets.textOf(item.exerciseId)}, zmień`}
                  testID={`plan-sets-${item.exerciseId}`}
                  onPress={() => sets.onEdit(item.exerciseId)}
                  style={[styles.sets, { backgroundColor: c.surface2, borderColor: c.borderMed }]}
                >
                  <Text style={[styles.setsText, { color: c.text }]}>{sets.textOf(item.exerciseId)}</Text>
                </Pressable>
              ) : null}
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
                    onPress={() => onChange((d) => removeAlternative(d, item.exerciseId, a.id))}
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
                  onPress={() => onAddAlternative(item.exerciseId)}
                  style={styles.altAddBox}
                >
                  <Text style={[styles.altAdd, { color: c.textMuted }]}>+ Alternatywa</Text>
                </Pressable>
              ) : null}
            </View>
          </FrameSegment>
        )}
      />

      {items.length < MAX_PLAN_EXERCISES ? (
        <Pressable
          {...tourTarget("pick")}
          accessibilityRole="button"
          testID="plan-add-exercise"
          onPress={onAdd}
          style={[styles.add, { borderColor: c.borderMed }]}
        >
          <Icon name="plusLines" size={16} strokeWidth={2.5} color={c.textMuted} />
          <Text style={[styles.addText, { color: c.textMuted }]}>Dodaj ćwiczenie</Text>
        </Pressable>
      ) : null}

      <View style={styles.muscles}>
        <MuscleMapToggle
          load={planMuscleLoad(items, exercises)}
          full={PLAN_FULL}
          hint="Ćwiczenia na partię; poboczna liczy się jako pół."
          gender={loadBodyGender()}
        />
      </View>
      {/* One window with two contents: iOS does not open a second one while the first fades out. */}
      <Modal
        isOpen={menuIndex >= 0 || linkIndex >= 0}
        onClose={() => {
          setMenuFor(null);
          setLinkFor(null);
        }}
        title={linkIndex >= 0 ? "Superseria" : (items[menuIndex]?.name ?? "")}
        maxWidth="sm"
      >
        {linkIndex >= 0 ? (
          <View testID="plan-superset-dialog" style={styles.menu}>
            <Text style={[styles.menuHint, { color: c.textSub }]}>{`Z czym połączyć ${items[linkIndex]?.name ?? ""}?`}</Text>
            {supersetCandidates(items, linkIndex).map((n) => (
              <Button
                key={items[n]!.exerciseId}
                fullWidth
                lines={2}
                size="lg"
                variant="secondary"
                testID={`plan-superset-pick-${items[n]!.exerciseId}`}
                onPress={() => {
                  onChange((d) => linkItems(d, linkIndex, n));
                  setLinkFor(null);
                }}
              >
                {items[n]!.name}
              </Button>
            ))}
            <Button fullWidth size="lg" variant="ghost" testID="plan-superset-cancel" onPress={() => setLinkFor(null)}>
              Anuluj
            </Button>
          </View>
        ) : (
          <View testID="plan-row-menu" style={styles.menu}>
            {role[menuIndex] ? (
              <Button
                fullWidth
                size="lg"
                variant="secondary"
                testID={`plan-row-superset-unlink-${menuFor}`}
                onPress={() => {
                  onChange((d) => unlinkItems(d, menuIndex));
                  setMenuFor(null);
                }}
              >
                Rozłącz superserię
              </Button>
            ) : supersetCandidates(items, menuIndex).length > 0 ? (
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
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  muscles: { marginTop: 16 },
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
  altsWithSets: { paddingLeft: 14 },
  sets: { flexShrink: 0, minWidth: 76, height: 28, alignItems: "center", justifyContent: "center", borderRadius: 8, borderWidth: 1, paddingHorizontal: 8 },
  setsText: { fontFamily: fonts.dmSans[700], fontSize: 14 },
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
  // Quiet, on the right: an alternative is an extra, and this stands on every row.
  altAddBox: { marginLeft: "auto" },
  altAdd: { fontFamily: fonts.dmSans[500], fontSize: 12 },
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
});
