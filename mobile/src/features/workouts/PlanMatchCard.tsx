import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { dayTitle } from "@/domain/planDays";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { aboutPlan, offeredPlans, PLAN_QUESTION_ORDER, PLAN_QUESTIONS, togglePart, type FocusPart, type PlanAnswers } from "@/domain/planMatch";
import { fittedDays, tailorNote, tailorPlan } from "@/domain/planTailor";
import type { WorkoutPlan } from "@/domain/types";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Icon, tourTarget } from "@/ui";
import { Segments } from "@/ui/Segments";
import { ScaledText as Text } from "@/ui/ScaledText";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { QuestionStep } from "./QuestionStep";
import { useExercises } from "./queries";

interface Props {
  plans: WorkoutPlan[];
  /** Saves the whole plan as the user's own and makes it active; gets the plan's first day and the exercises changed to the answers, by day (ADR 115). */
  onChoose: (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => void;
  onOpenPlans: () => void;
  onEmptyWorkout?: () => void;
  /** "Pomiń" (#578): Start proposes no plan any more. */
  onDismiss?: () => void;
  /** Opened from Plany (ADR 115): the questions start at once and "Zamknij" stands in place of "Gotowe plany". */
  onClose?: () => void;
}

const WHY_ITEM = { focus: "dodane dla Ciebie", machine: "na maszynie" };

/** Start without an own plan (ADR 100, PWA PlanMatchCard): a few questions, one tap each, then the built-in plan that fits and a second one. */
export function PlanMatchCard({ plans, onChoose, onOpenPlans, onEmptyWorkout, onDismiss, onClose }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [answers, setAnswers] = useState<PlanAnswers>({});
  /** -1 = the invitation, then the questions, then the proposal. */
  const [step, setStep] = useState(onClose ? 0 : -1);
  const [second, setSecond] = useState(false);
  /** The day of the proposed plan on the screen. */
  const [dayIndex, setDayIndex] = useState(0);
  // For the photos of the proposed plan; a plan row only has names.
  const exercises = useExercises(step >= PLAN_QUESTION_ORDER.length);

  const go = (to: number) => {
    setSecond(false);
    setDayIndex(0);
    setStep(to);
  };
  const question = step >= 0 ? PLAN_QUESTION_ORDER[step] : undefined;
  const available = plans.some((p) => p.creatorUserId === null && p.programName && aboutPlan(p.programName));

  const title = (text: string) => (
    <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
      {text}
    </Text>
  );
  const sub = (text: string) => <Text style={[styles.sub, { color: c.textSub }]}>{text}</Text>;

  let content;
  if (step < 0) {
    content = (
      <>
        <View>
          {title("Nie masz jeszcze planu")}
          {sub(available ? "Kilka pytań i dobierzemy plan dla Ciebie." : "Gotowe plany pobiorą się po połączeniu z internetem. Możesz zacząć od pustego treningu.")}
        </View>
        {available ? (
          <View {...tourTarget("plan")}>
            <Button size="lg" fullWidth testID="plan-match-start" onPress={() => go(0)}>
              Dobierz plan
            </Button>
          </View>
        ) : null}
        <View style={styles.links}>
          {available ? (
            <Button variant="ghost" testID="plan-match-all" onPress={onOpenPlans}>
              Gotowe plany
            </Button>
          ) : null}
          <Button variant="ghost" testID="plan-match-empty" onPress={onEmptyWorkout}>
            Pusty trening
          </Button>
          <Button variant="ghost" testID="plan-match-dismiss" onPress={onDismiss}>
            Pomiń
          </Button>
        </View>
      </>
    );
  } else if (question) {
    content = (
      <QuestionStep
        testIDPrefix="plan-match"
        count={`Pytanie ${step + 1} z ${PLAN_QUESTION_ORDER.length}`}
        heading={title(PLAN_QUESTIONS[question].title)}
        hint={PLAN_QUESTIONS[question].hint}
        options={PLAN_QUESTIONS[question].options}
        value={answers[question]}
        onPick={(value) => {
          if (question === "parts") setAnswers({ ...answers, parts: togglePart(answers.parts, value as FocusPart) });
          else {
            setAnswers({ ...answers, [question]: value });
            go(step + 1);
          }
        }}
        onNext={question === "parts" ? () => go(step + 1) : undefined}
        onBack={() => (step === 0 && onClose ? onClose() : go(step - 1))}
        onSkip={
          question === "who" || question === "parts"
            ? undefined
            : () => {
                setAnswers({ ...answers, [question]: undefined });
                go(step + 1);
              }
        }
      />
    );
  } else {
    const offered = offeredPlans(plans, answers);
    const shown = offered[second ? 1 : 0] ?? offered[0];
    const other = offered.find((g) => g !== shown);
    const about = shown && aboutPlan(shown.name);
    const tailored = shown ? tailorPlan(shown.days.map((d) => d.items), answers, exercises) : [];
    const note = shown && tailorNote(answers, tailored, shown.days.map((d) => d.items.length));
    content = (
      <>
        {shown ? (
          <>
            <View>
              <Text style={[styles.label, { color: c.textSub }]}>{second ? "Drugi pasujący plan" : "Proponujemy Ci ten plan"}</Text>
              {title(shown.name)}
              {about ? (
                <>
                  <Text style={[styles.week, tabularNums, { color: c.text }]}>{about.week}</Text>
                  {sub(about.why)}
                  {note ? (
                    <Text testID="plan-match-note" style={[styles.week, { color: c.text }]}>
                      {note}
                    </Text>
                  ) : null}
                </>
              ) : null}
            </View>
            <Button size="lg" fullWidth testID="plan-match-choose" onPress={() => onChoose(shown.days[0]!, fittedDays(shown.days, tailored))}>
              Wybieram ten plan
            </Button>
            <View>
              <Segments quiet testID="plan-match-day" options={shown.days.map((d, i) => ({ id: String(i), label: dayTitle(d) }))} value={String(dayIndex)} onChange={(i) => setDayIndex(Number(i))} />
              {tailored[dayIndex]?.map((item, i) => {
                const exercise = exercises.find((e) => e.id === item.exerciseId);
                const known = exercise ?? shown.days[dayIndex]?.items.find((x) => x.exerciseId === item.exerciseId)?.exercise;
                const parts = known ? mainPartLabels(known).join(", ") : "";
                return (
                  <View key={item.exerciseId} style={[styles.item, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                    {exercise?.photos?.length ? (
                      <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
                    ) : (
                      <View style={[styles.noPhoto, { backgroundColor: c.surface2 }]}>
                        <Icon name="dumbbell" size={20} color={c.textMuted} />
                      </View>
                    )}
                    <View style={styles.itemText}>
                      <Text style={[styles.itemName, { color: c.text }]}>{item.name}</Text>
                      <Text style={[styles.itemParts, { color: c.textSub }]}>{[parts, item.why && WHY_ITEM[item.why]].filter(Boolean).join(" · ")}</Text>
                    </View>
                  </View>
                );
              })}
            </View>
            {other ? (
              <Button variant="secondary" fullWidth testID="plan-match-other" onPress={() => {
                  setSecond(!second);
                  setDayIndex(0);
                }}>
                {`Zobacz też: ${other.name}`}
              </Button>
            ) : null}
          </>
        ) : (
          <View>
            {title("Tego planu nie ma jeszcze na tym urządzeniu")}
            {sub("Połącz się z internetem albo wybierz inny z gotowych planów.")}
          </View>
        )}
        <View style={styles.nav}>
          <Button variant="ghost" testID="plan-match-back" onPress={() => go(PLAN_QUESTION_ORDER.length - 1)}>
            Wstecz
          </Button>
          <Button variant="ghost" testID="plan-match-all" onPress={onClose ?? onOpenPlans}>
            {onClose ? "Zamknij" : "Gotowe plany"}
          </Button>
        </View>
      </>
    );
  }

  return (
    <View testID="plan-match" style={onClose ? styles.inWindow : [styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 20, gap: 16 },
  inWindow: { gap: 16 },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 26 },
  sub: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginTop: 4 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  week: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21, marginTop: 4 },
  links: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  nav: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 10 },
  noPhoto: { width: 44, height: 44, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  itemText: { flex: 1, minWidth: 0 },
  itemName: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
  itemParts: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
});
