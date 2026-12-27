import type { ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

interface QuestionStepProps {
  /** "Pytanie 2 z 4". */
  count: string;
  heading: ReactNode;
  hint?: string;
  options: readonly { value: string; label: string }[];
  value: string | readonly string[] | undefined;
  onPick: (value: string) => void;
  onBack: () => void;
  /** Missing = the question must be answered. */
  onSkip?: () => void;
  /** Several answers may be picked; this goes on, also with none. */
  onNext?: () => void;
  testIDPrefix: string;
}

/** One question with one tap per answer, on the cards of a new user (ADR 100, 103; PWA QuestionStep). */
export function QuestionStep({ count, heading, hint, options, value, onPick, onBack, onSkip, onNext, testIDPrefix }: QuestionStepProps) {
  const c = useTheme().theme.colors;
  return (
    <>
      <View>
        <Text style={[styles.label, tabularNums, { color: c.textSub }]}>{count}</Text>
        {heading}
        {hint ? <Text style={[styles.hint, { color: c.textSub }]}>{hint}</Text> : null}
      </View>
      <View style={onNext ? styles.grid : styles.options}>
        {options.map((o) => {
          const picked = typeof value === "string" ? value === o.value : !!value?.includes(o.value);
          return (
            <Pressable
              key={o.value}
              accessibilityRole="button"
              accessibilityState={{ selected: picked }}
              testID={`${testIDPrefix}-${o.value}`}
              onPress={() => onPick(o.value)}
              style={({ pressed }) => [styles.option, onNext && styles.half, { backgroundColor: pressed || picked ? c.surface3 : c.surface2, borderColor: picked ? c.textMuted : c.border }]}
            >
              <Text style={[styles.optionText, { color: c.text }]}>{o.label}</Text>
            </Pressable>
          );
        })}
      </View>
      <View style={styles.nav}>
        <Button variant="ghost" testID={`${testIDPrefix}-back`} onPress={onBack}>
          Wstecz
        </Button>
        {onSkip ? (
          <Button variant="ghost" testID={`${testIDPrefix}-skip`} onPress={onSkip}>
            Pomiń
          </Button>
        ) : null}
        {onNext ? (
          <Button testID={`${testIDPrefix}-next`} onPress={onNext}>
            {value?.length ? "Dalej" : "Wszystko po równo"}
          </Button>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21, marginTop: 4 },
  options: { gap: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  half: { flexGrow: 1, flexBasis: "45%" },
  option: { minHeight: 52, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1 },
  optionText: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  nav: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
});
