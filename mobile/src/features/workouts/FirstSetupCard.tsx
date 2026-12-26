import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { getProfile, setWeeklyGoals } from "@/db/repositories";
import { SETUP_QUESTIONS, type SetupId } from "@/domain/firstSetup";
import { parseBodyGender } from "@/domain/muscleLoad";
import { changeGoal } from "@/domain/weeklyStreak";
import {
  goalHistory, loadBodyGender, loadProgressionSettings, loadRestEnabled, loadRestSeconds, loadWeightStep, loadWeightTracking,
  saveBodyGender, saveProgressionSettings, saveRestEnabled, saveRestSeconds, saveWeightStep, saveWeightTracking,
} from "@/features/settings/progressionStore";
import { useAction, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Button } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { QuestionStep } from "./QuestionStep";

/** The settings of a new user, right after the first plan (#540, ADR 103; PWA FirstSetupCard). Every answer is saved at once, the same places as Ustawienia → Trening. */
export function FirstSetupCard({ onDone }: { onDone: () => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const act = useAction();
  const goals = useDbQuery(getProfile)?.weeklyGoals;
  /** -1 = the invitation, then the questions. */
  const [step, setStep] = useState(-1);
  const go = (to: number) => (to >= SETUP_QUESTIONS.length ? onDone() : setStep(to));

  const current: Record<SetupId, string | undefined> = {
    goal: goals?.at(-1)?.goal.toString(),
    suggestions: loadProgressionSettings().enabled ? "1" : "0",
    rest: loadRestEnabled() ? String(loadRestSeconds()) : "0",
    step: String(loadWeightStep()),
    weight: loadWeightTracking(false) ? "1" : "0",
    body: loadBodyGender(),
  };
  const save = (id: SetupId, value: string) => {
    if (id === "goal") act((ctx) => setWeeklyGoals(ctx, changeGoal(goalHistory(goals), Number(value), new Date())));
    if (id === "suggestions") saveProgressionSettings({ ...loadProgressionSettings(), enabled: value === "1" });
    if (id === "rest") {
      saveRestEnabled(value !== "0");
      if (value !== "0") saveRestSeconds(Number(value));
    }
    if (id === "step") saveWeightStep(Number(value));
    if (id === "weight") saveWeightTracking(value === "1");
    if (id === "body") saveBodyGender(parseBodyGender(value));
  };

  const question = SETUP_QUESTIONS[step];
  const title = (text: string) => (
    <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
      {text}
    </Text>
  );
  return (
    <View testID="first-setup" style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      {question ? (
        <QuestionStep
          testIDPrefix="first-setup"
          count={`Ustawienie ${step + 1} z ${SETUP_QUESTIONS.length}`}
          heading={title(question.title)}
          hint={question.hint}
          options={question.options}
          value={current[question.id]}
          onPick={(value) => {
            save(question.id, value);
            go(step + 1);
          }}
          onBack={() => go(step - 1)}
          onSkip={() => go(step + 1)}
        />
      ) : (
        <>
          <View>
            {title("Plan jest gotowy")}
            <Text style={[styles.sub, { color: c.textSub }]}>Zostały ustawienia treningu. Zmienisz je zawsze w Ustawieniach.</Text>
          </View>
          <View style={styles.actions}>
            <Button size="lg" fullWidth testID="first-setup-default" onPress={onDone}>
              Zostaw domyślne
            </Button>
            <Button variant="secondary" size="lg" fullWidth testID="first-setup-start" onPress={() => go(0)}>
              Ustaw po swojemu
            </Button>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 20, gap: 16 },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 26 },
  sub: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginTop: 4 },
  actions: { gap: 8 },
});
