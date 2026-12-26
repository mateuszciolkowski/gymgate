import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { dayTitle } from "@/domain/planDays";
import { aboutPlan, offeredPlans, PLAN_QUESTIONS, planQuestions, type PlanAnswers } from "@/domain/planMatch";
import type { WorkoutPlan } from "@/domain/types";
import { cardShape, fonts, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Button, tourTarget } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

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

  const go = (to: number) => {
    setSecond(false);
    setStep(to);
  };
  const questions = planQuestions(answers);
  const question = step >= 0 ? questions[step] : undefined;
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
    const { title: text, options } = PLAN_QUESTIONS[question];
    content = (
      <>
        {title(text)}
        <View style={styles.options}>
          {options.map((o) => {
            const picked = answers[question] === o.value;
            return (
              <Pressable
                key={o.value}
                accessibilityRole="button"
                accessibilityState={{ selected: picked }}
                testID={`plan-match-${o.value}`}
                onPress={() => {
                  setAnswers({ ...answers, [question]: o.value });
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
            <View testID="plan-match-days">
              {shown.days.map((day, i) => (
                <View key={day.id} style={[styles.day, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                  <Text style={[styles.dayTitle, { color: c.text }]}>{dayTitle(day)}</Text>
                  <Text style={[styles.dayItems, { color: c.textSub }]}>{day.items.map((item) => item.exercise.name).join(", ")}</Text>
                </View>
              ))}
            </View>
            {other ? (
              <Button variant="secondary" fullWidth testID="plan-match-other" onPress={() => setSecond(!second)}>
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
          <Button variant="ghost" testID="plan-match-back" onPress={() => go(questions.length - 1)}>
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
  day: { paddingVertical: 10 },
  dayTitle: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  dayItems: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
});
