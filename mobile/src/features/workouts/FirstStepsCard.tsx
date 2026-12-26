import { StyleSheet, View } from "react-native";
import { FIRST_STEP_TEXT, FIRST_STEPS, type FirstStep, type FirstStepId } from "@/domain/firstSteps";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, Icon } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

interface Props {
  steps: FirstStep[];
  onSkip: (ids: readonly FirstStepId[]) => void;
}

/** "Pierwsze kroki" on Start (ADR 100, PWA FirstStepsCard): what to do now, with what is done ticked; one step or all of it can be skipped. */
export function FirstStepsCard({ steps, onSkip }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <View testID="first-steps" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      <View style={styles.head}>
        <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
          Pierwsze kroki
        </Text>
        <Button variant="ghost" testID="first-steps-skip-all" style={styles.edge} onPress={() => onSkip(FIRST_STEPS)}>
          Pomiń samouczek
        </Button>
      </View>
      {steps.map(({ id, state }) => {
        const current = state === "current";
        const done = state === "done";
        const { title, hint } = FIRST_STEP_TEXT[id];
        return (
          <View key={id} testID={`first-step-${id}-${state}`} style={[styles.step, current && styles.current]}>
            <View style={[styles.mark, { backgroundColor: done ? c.surface3 : "transparent", borderColor: done ? c.surface3 : current ? c.a1 : c.borderStrong }]}>
              {done ? <Icon name="check" size={12} strokeWidth={3.5} color={c.text} /> : null}
            </View>
            <View style={styles.text}>
              <Text accessibilityLabel={done ? `${title}, zrobione` : undefined} style={[styles.name, current && styles.nameCurrent, { color: current ? c.text : c.textMuted }]}>
                {state === "skipped" ? `${title} (pominięte)` : title}
              </Text>
              {current ? <Text style={[styles.hint, { color: c.textSub }]}>{hint}</Text> : null}
            </View>
            {current ? (
              <Button variant="ghost" testID="first-steps-skip" accessibilityLabel={`Pomiń krok: ${title}`} style={[styles.edge, styles.skip]} onPress={() => onSkip([id])}>
                Pomiń
              </Button>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** The current step's hint on the workout screen, where the user does it. */
export function FirstStepHint({ text, onSkip }: { text: string; onSkip: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View testID="first-step-hint" style={[styles.strip, { backgroundColor: c.surface2, borderColor: c.borderMed }]}>
      <Text style={[styles.stripText, { color: c.text }]}>{text}</Text>
      <Button variant="ghost" testID="first-step-hint-skip" accessibilityLabel="Pomiń podpowiedź" onPress={onSkip}>
        Pomiń
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 20, marginBottom: 24 },
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 },
  title: { fontFamily: pwaBarlow[800], fontSize: 16, lineHeight: 22 },
  edge: { marginRight: -12 },
  step: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingVertical: 6 },
  current: { paddingVertical: 10 },
  mark: { width: 20, height: 20, marginTop: 1, borderRadius: 10, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  text: { flex: 1, minWidth: 0 },
  name: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 22 },
  nameCurrent: { fontFamily: fonts.dmSans[700] },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
  skip: { marginVertical: -8 },
  strip: { flexDirection: "row", alignItems: "center", gap: 8, borderRadius: 12, borderWidth: 1, paddingLeft: 16, paddingRight: 4, paddingVertical: 4, marginBottom: 12 },
  stripText: { flex: 1, minWidth: 0, fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20, paddingVertical: 6 },
});
