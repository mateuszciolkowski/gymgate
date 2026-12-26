import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { dayTitle } from "@/domain/planDays";
import { mainPartLabels } from "@/domain/exerciseFilter";
import { aboutPlan, offeredPlans, PLAN_QUESTION_ORDER, PLAN_QUESTIONS, planOptions, type PlanAnswers } from "@/domain/planMatch";
import type { WorkoutPlan } from "@/domain/types";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, Icon, tourTarget } from "@/ui";
import { Segments } from "@/ui/Segments";
import { ScaledText as Text } from "@/ui/ScaledText";
import { ExercisePhotoButton } from "./ExercisePhotoButton";
import { useExercises } from "./queries";

interface Props {
  plans: WorkoutPlan[];
  /** Saves the whole plan as the user's own and makes it active; gets the plan's first day. */
  onChoose: (firstDay: WorkoutPlan) => void;
  onOpenPlans: () => void;
  onEmptyWorkout: () => void;
}

/** Start without an own plan (ADR 100, PWA PlanMatchCard): a few questions, one tap each, then the built-in plan that fits and a second one. */
export function PlanMatchCard({ plans, onChoose, onOpenPlans, onEmptyWorkout }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [answers, setAnswers] = useState<PlanAnswers>({});
  /** -1 = the invitation, then the questions, then the proposal. */
  const [step, setStep] = useState(-1);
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
          {sub(available ? "Odpowiedz na kilka krótkich pytań, a dopasujemy plan do Ciebie." : "Gotowe plany pobiorą się po połączeniu z internetem. Możesz zacząć od pustego treningu.")}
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
        </View>
      </>
    );
  } else if (question) {
    content = (
      <>
        <View>
          <Text style={[styles.label, tabularNums, { color: c.textSub }]}>{`Pytanie ${step + 1} z ${PLAN_QUESTION_ORDER.length}`}</Text>
          {title(PLAN_QUESTIONS[question].title)}
        </View>
        <View style={styles.options}>
          {planOptions(question, answers).map((o) => {
            const picked = answers[question] === o.value;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="button"
                accessibilityState={{ selected: picked }}
                testID={`plan-match-${o.value}`}
                onPress={() => {
                  // The focus answers differ between the two versions, so another version starts that one over.
                  setAnswers({ ...answers, ...(question === "who" && o.value !== answers.who && { focus: undefined }), [question]: o.value });
                  go(step + 1);
                }}
                style={({ pressed }) => [styles.option, { backgroundColor: pressed || picked ? c.surface3 : c.surface2, borderColor: picked ? c.textMuted : c.border }]}
              >
                <Text style={[styles.optionText, { color: c.text }]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.nav}>
          <Button variant="ghost" testID="plan-match-back" onPress={() => go(step - 1)}>
            Wstecz
          </Button>
          {question !== "who" ? (
            <Button
              variant="ghost"
              testID="plan-match-skip"
              onPress={() => {
                setAnswers({ ...answers, [question]: undefined });
                go(step + 1);
              }}
            >
              Pomiń
            </Button>
          ) : null}
        </View>
      </>
    );
  } else {
    const offered = offeredPlans(plans, answers);
    const shown = offered[second ? 1 : 0] ?? offered[0];
    const other = offered.find((g) => g !== shown);
    const about = shown && aboutPlan(shown.name);
    const day = shown?.days[dayIndex];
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
                </>
              ) : null}
            </View>
            <Button size="lg" fullWidth testID="plan-match-choose" onPress={() => onChoose(shown.days[0]!)}>
              Wybieram ten plan
            </Button>
            <View>
              <Segments quiet testID="plan-match-day" options={shown.days.map((d, i) => ({ id: String(i), label: dayTitle(d) }))} value={String(dayIndex)} onChange={(i) => setDayIndex(Number(i))} />
              {day?.items.map((item, i) => {
                const exercise = exercises.find((e) => e.id === item.exerciseId);
                return (
                  <View key={item.id} style={[styles.item, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                    {exercise?.photos?.length ? (
                      <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
                    ) : (
                      <View style={[styles.noPhoto, { backgroundColor: c.surface2 }]}>
                        <Icon name="dumbbell" size={20} color={c.textMuted} />
                      </View>
                    )}
                    <View style={styles.itemText}>
                      <Text style={[styles.itemName, { color: c.text }]}>{item.exercise.name}</Text>
                      <Text style={[styles.itemParts, { color: c.textSub }]}>{mainPartLabels(exercise ?? item.exercise).join(", ")}</Text>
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
          <Button variant="ghost" testID="plan-match-all" onPress={onOpenPlans}>
            Gotowe plany
          </Button>
        </View>
      </>
    );
  }

  return (
    <View testID="plan-match" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 20, gap: 16 },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 26 },
  sub: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginTop: 4 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  week: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 21, marginTop: 4 },
  links: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
  nav: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  options: { gap: 8 },
  option: { minHeight: 52, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  optionText: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  item: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 10 },
  noPhoto: { width: 44, height: 44, borderRadius: 11, alignItems: "center", justifyContent: "center" },
  itemText: { flex: 1, minWidth: 0 },
  itemName: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 20 },
  itemParts: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
});
