import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { bodyPartLabel } from "@/domain/muscles";
import { dayTitle, programVersion, recommendedDayId, type PlanGroup } from "@/domain/planDays";
import { mainWorkouts, trainedToday } from "@/domain/workoutDates";
import { AUDIENCE_LABEL, exerciseCountLabel, planMuscles } from "@/domain/planList";
import { isFavoriteGroup, isOutsideGoal, programLastDone } from "@/domain/planShelf";
import { familyDays, planWho, whoVariants, type PlanFamily, type PlanWho } from "@/domain/planFamilies";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { supersetLabels } from "@/domain/superset";
import type { Workout, WorkoutPlan } from "@/domain/types";
import { SupersetChip } from "@/features/workouts/SupersetChip";
import { useExercises } from "@/features/workouts/queries";
import { fonts, pwaBarlow, tabularNums, toBoxShadow, useTheme } from "@/theme";
import { Button, Icon, IconButton, Modal, Segments, tourTarget, useOpenAfterClose, useTourPress } from "@/ui";
import { GoalSwitch } from "./GoalSwitch";
import { PlanExerciseRow } from "./PlanExerciseRow";
import { NewVersionConfirm } from "./NewVersionConfirm";

const dayMonth = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });

interface MenuAction {
  label: string;
  testID: string;
  onPress: () => void;
  danger?: boolean;
}

/** "⋯" of a plan (or of a built-in day, for an admin). `onNewVersion` adds "Utwórz nową wersję", which asks first (ADR 046). */
function PlanMenu({ id, title, actions, onNewVersion, children }: { id: string; title: string; actions: MenuAction[]; onNewVersion?: () => void; children?: ReactNode }) {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [versionOpen, setVersionOpen] = useState(false);
  const { openAfterClose, onDismiss } = useOpenAfterClose(() => setOpen(false));
  const all: MenuAction[] = onNewVersion ? [...actions, { label: "Utwórz nową wersję", testID: `plan-new-version-${id}`, onPress: () => openAfterClose(() => setVersionOpen(true)) }] : actions;
  const button = (a: MenuAction) => (
    <Button
      key={a.testID}
      variant={a.danger ? "danger" : "secondary"}
      fullWidth
      testID={a.testID}
      onPress={() => {
        setOpen(false);
        a.onPress();
      }}
    >
      {a.label}
    </Button>
  );
  return (
    <>
      <IconButton label="Więcej" variant="ghost" size={44} testID={`plan-more-${id}`} onPress={() => setOpen(true)}>
        <Icon name="more" size={18} color={theme.colors.textSub} />
      </IconButton>
      <Modal isOpen={open} onClose={() => setOpen(false)} title={title} maxWidth="sm" onDismiss={onDismiss}>
        <View style={styles.menu}>
          {all.filter((a) => !a.danger).map(button)}
          {children}
          {all.filter((a) => a.danger).map(button)}
        </View>
      </Modal>
      {onNewVersion ? (
        <NewVersionConfirm
          isOpen={versionOpen}
          onClose={() => setVersionOpen(false)}
          onConfirm={() => {
            setVersionOpen(false);
            onNewVersion();
          }}
        />
      ) : null}
    </>
  );
}

function Chevron({ up, size = 16 }: { up: boolean; size?: number }) {
  const { theme } = useTheme();
  return (
    <View style={up && styles.up}>
      <Icon name="chevronDown" size={size} strokeWidth={2.4} color={theme.colors.textMuted} />
    </View>
  );
}

/** The day's exercises: photo, name and main parts, with superset marks (#341) and alternatives (#295). */
function DayExercises({ plan }: { plan: WorkoutPlan }) {
  const c = useTheme().theme.colors;
  const exercises = useExercises();
  const labels = supersetLabels(plan.items);
  return (
    <View testID={`plan-items-${plan.id}`} style={styles.items}>
      {plan.items.map((item, i) => (
        <PlanExerciseRow
          key={item.id}
          exercise={exercises.find((e) => e.id === item.exerciseId)}
          name={item.exercise.name}
          sub={mainPartLabels(item.exercise).join(", ")}
          first={i === 0}
          mark={labels[i] ? <SupersetChip label={labels[i]} testID={`plan-item-superset-${item.id}`} /> : null}
        >
          {item.alternatives?.length ? (
            <Text testID={`plan-item-alts-${item.id}`} style={[styles.itemAlts, { color: c.textMuted }]}>
              Zamiennie: {item.alternatives.map((a) => a.name).join(", ")}
            </Text>
          ) : null}
        </PlanExerciseRow>
      ))}
    </View>
  );
}

export interface PlanCardProps {
  group: PlanGroup<WorkoutPlan>;
  /** The plan with its variants: for whom and how many days a week (ADR 113, 117); `group` is the one shown. */
  family: PlanFamily<WorkoutPlan>;
  onWho: (who: PlanWho) => void;
  onVariant: (key: string) => void;
  /** "Moje": can be started, edited and set active; otherwise a built-in template, which is copied (ADR 058). */
  mine: boolean;
  active: boolean;
  isOpen: boolean;
  /** Missing on the active plan: it is always open. */
  onToggle?: () => void;
  workouts: Workout[];
  /** The user may change this row: an admin also changes built-in ones. */
  canEdit: boolean;
  onStart: (plan: WorkoutPlan) => void;
  onCopy: () => void;
  onEditPlan: (plan: WorkoutPlan) => void;
  onEditProgram: (programId: string) => void;
  onActivate: (active: boolean) => void;
  onFavorite: () => void;
  /** "Licz do celu tygodnia" (ADR 125). */
  onOutsideGoal: (outsideGoal: boolean) => void;
  onNewVersion: (plan: WorkoutPlan) => void;
  onDelete: (plan: WorkoutPlan) => void;
}

/**
 * A plan on Plany (ADR 081, PWA PlanCard). Closed: one row. Open: its days as rows that show their exercises on a tap.
 * The active plan has the accent frame and the only filled button, for today's day; everything rare is under "⋯".
 */
export function PlanCard({ group, family, onWho, onVariant, mine, active, isOpen, onToggle, workouts, canEdit, onStart, onCopy, onEditPlan, onEditProgram, onActivate, onFavorite, onOutsideGoal, onNewVersion, onDelete }: PlanCardProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [openDay, setOpenDay] = useState<string | null>(null);
  const { days, programId, key } = group;
  const first = days[0]!;
  useTourPress("day", isOpen && !mine ? () => setOpenDay(first.id) : null);
  const today = active ? days.find((d) => d.id === recommendedDayId(days, workouts)) : undefined;
  const favorite = mine && isFavoriteGroup(group);
  const version = programVersion(days);
  const lastDone = mine ? programLastDone(days, workouts) : null;
  const meta = [
    programId ? family.variants.length > 1 ? "Kilka wariantów" : familyDays([group]) : exerciseCountLabel(first.items.length),
    !programId && first.shortName && first.shortName !== first.name && `Skrót: ${first.shortName}`,
    mine && version > 1 && `Wersja ${version}`,
    mine ? (lastDone ? `ostatnio ${dayMonth(lastDone)}` : "jeszcze bez treningu") : family.who.length > 1 ? "Kobieta i mężczyzna" : AUDIENCE_LABEL[first.audience ?? "UNISEX"],
    mine && isOutsideGoal(group) && "poza celem",
  ].filter(Boolean).join(" · ");

  const who = planWho(group.name);
  const dayVariants = whoVariants(family, who);

  const rowActions = (plan: WorkoutPlan): MenuAction[] => [
    { label: "Edytuj plan", testID: `plan-edit-${plan.id}`, onPress: () => onEditPlan(plan) },
    { label: "Usuń plan", testID: `plan-delete-${plan.id}`, onPress: () => onDelete(plan), danger: true },
  ];
  const ownActions: MenuAction[] = [
    ...(programId ? [{ label: "Edytuj plan", testID: `program-edit-${programId}`, onPress: () => onEditProgram(programId) }] : rowActions(first)),
    { label: favorite ? "Usuń z ulubionych" : "Dodaj do ulubionych", testID: `plan-favorite-${key}`, onPress: onFavorite },
    ...(active ? [{ label: "Wyłącz jako aktywny", testID: `plan-deactivate-${key}`, onPress: () => onActivate(false) }] : []),
  ];

  const title = (
    <View style={styles.flex}>
      <View style={styles.nameLine}>
        <Text style={[isOpen ? styles.nameOpen : styles.name, display(700, true), { color: c.text }]}>{family.name}</Text>
        {favorite ? (
          <Text accessibilityLabel="Ulubiony" testID={`plan-starred-${key}`} style={{ color: c.textSub, fontSize: 14 }}>
            ★
          </Text>
        ) : null}
        {active ? (
          <Text testID={`plan-active-label-${key}`} style={[styles.activeLabel, { color: c.a2, backgroundColor: c.surface2 }]}>
            Aktywny
          </Text>
        ) : null}
      </View>
      <Text testID={`plan-meta-${key}`} style={[styles.meta, tabularNums, { color: c.textMuted }]}>
        {meta}
      </Text>
    </View>
  );

  return (
    <View
      testID={`program-${key}`}
      style={[
        styles.card,
        { backgroundColor: c.surface, borderColor: active ? c.a1 : c.borderMed, borderRadius: theme.radii.lg, boxShadow: toBoxShadow(theme.cardShadow) },
      ]}
    >
      <View style={styles.line}>
        {onToggle ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} testID={`program-toggle-${key}`} onPress={onToggle} style={styles.head}>
            {title}
            <Chevron up={isOpen} />
          </Pressable>
        ) : (
          <View style={styles.head}>{title}</View>
        )}
        {mine && isOpen ? (
          <PlanMenu id={key} title={group.name} actions={ownActions} onNewVersion={programId ? undefined : () => onNewVersion(first)}>
            <GoalSwitch outsideGoal={isOutsideGoal(group)} onChange={onOutsideGoal} active={active} />
          </PlanMenu>
        ) : null}
      </View>

      {isOpen && family.variants.length > 1 ? (
        <View style={[styles.main, styles.variants]}>
          {who && family.who.length > 1 ? (
            <View accessibilityLabel="Dla kogo">
              <Segments quiet testID="plan-who" options={family.who.map((w) => ({ id: w, label: w }))} value={who} onChange={onWho} />
            </View>
          ) : null}
          {dayVariants.length > 1 ? (
            <View accessibilityLabel="Ile dni w tygodniu">
              <Segments quiet testID="plan-variant" options={dayVariants.map((v) => ({ id: v.key, label: familyDays([v]) }))} value={key} onChange={onVariant} />
            </View>
          ) : null}
        </View>
      ) : null}
      {isOpen && !mine ? (
        <View {...tourTarget("use")} style={styles.main}>
          <Button size="lg" fullWidth testID={`plan-copy-${key}`} onPress={onCopy}>
            Dodaj do moich planów
          </Button>
        </View>
      ) : isOpen && today ? (
        <View style={styles.main}>
          <Button size="lg" fullWidth testID="plan-start-today" onPress={() => onStart(today)}>
            {programId ? `Rozpocznij ${dayTitle(today)}` : "Rozpocznij trening"}
          </Button>
        </View>
      ) : isOpen && !active ? (
        <View style={styles.main}>
          <Button variant="secondary" fullWidth testID={`plan-active-${key}`} onPress={() => onActivate(true)}>
            Ustaw jako aktywny
          </Button>
        </View>
      ) : null}

      {isOpen
        ? days.map((d) => {
            const shown = openDay === d.id;
            const name = programId ? dayTitle(d) : "Ćwiczenia";
            const sub = [programId && exerciseCountLabel(d.items.length), planMuscles(d).map(bodyPartLabel).join(", ")].filter(Boolean).join(" · ");
            return (
              <View key={d.id} testID={`plan-${d.id}`} style={[styles.day, { borderTopColor: c.border }]}>
                <View style={styles.line}>
                  <Pressable
                    {...(!mine && d === first && tourTarget("day"))}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: shown }}
                    testID={`plan-toggle-${d.id}`}
                    onPress={() => setOpenDay(shown ? null : d.id)}
                    style={styles.dayHead}
                  >
                    <View style={styles.dayNameLine}>
                      <Text numberOfLines={1} style={[styles.dayName, { color: c.text }]}>
                        {name}
                      </Text>
                      <Chevron up={shown} size={15} />
                    </View>
                    <Text style={[styles.meta, { color: c.textMuted }]}>
                      {sub}
                      {programId && d.dayOptional ? <Text testID={`plan-extra-${d.id}`}>{`${sub ? " · " : ""}Dodatkowy`}</Text> : null}
                    </Text>
                  </Pressable>
                  {!mine ? (
                    canEdit ? <PlanMenu id={d.id} title={d.name} actions={rowActions(d)} onNewVersion={() => onNewVersion(d)} /> : null
                  ) : d === today ? (
                    programId ? <Text style={[styles.today, { color: c.a2 }]}>{trainedToday(mainWorkouts(workouts, group.days)) ? "Następny" : "Dziś"}</Text> : null
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Zacznij trening: ${programId ? name : group.name}`}
                      testID={`plan-start-${d.id}`}
                      onPress={() => onStart(d)}
                      style={styles.start}
                    >
                      <Text style={[styles.startText, { color: c.text }]}>Zacznij</Text>
                    </Pressable>
                  )}
                </View>
                {shown ? <DayExercises plan={d} /> : null}
              </View>
            );
          })
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  up: { transform: [{ rotate: "180deg" }] },
  menu: { gap: 8 },
  card: { borderWidth: 1.5, marginBottom: 12, overflow: "hidden" },
  line: { flexDirection: "row", alignItems: "center", paddingRight: 8 },
  head: { flex: 1, minWidth: 0, minHeight: 68, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, paddingLeft: 16, paddingRight: 8 },
  nameLine: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8, rowGap: 2 },
  name: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 20 },
  nameOpen: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 20, lineHeight: 25 },
  activeLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, paddingHorizontal: 8, paddingVertical: 1, borderRadius: 6, overflow: "hidden" },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18, marginTop: 1 },
  main: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 14 },
  variants: { gap: 8 },
  day: { borderTopWidth: 1 },
  dayHead: { flex: 1, minWidth: 0, minHeight: 60, justifyContent: "center", paddingVertical: 8, paddingLeft: 16, paddingRight: 8 },
  dayNameLine: { flexDirection: "row", alignItems: "center", gap: 6 },
  dayName: { flexShrink: 1, fontFamily: fonts.dmSans[600], fontSize: 15, lineHeight: 20 },
  today: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18, paddingHorizontal: 8 },
  start: { minHeight: 44, justifyContent: "center", paddingHorizontal: 8 },
  startText: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  items: { paddingHorizontal: 16, paddingBottom: 8 },
  itemAlts: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
