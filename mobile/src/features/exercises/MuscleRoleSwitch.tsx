import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, toBoxShadow, useTheme } from "@/theme";

/** "Główna | Dodatkowa" under each chosen muscle group in the exercise form (PWA MuscleRoleSwitch, ADR 017). */
export function MuscleRoleSwitch({
  label,
  primary,
  lockMain,
  disabled,
  testID,
  onChange,
}: {
  label: string;
  primary: boolean;
  /** The last main group cannot become secondary (ADR 017: at least one main group). */
  lockMain: boolean;
  disabled?: boolean;
  testID: string;
  onChange: (primary: boolean) => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const option = (value: boolean, text: string) => {
    const on = primary === value;
    const locked = !value && lockMain && primary;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: on, disabled: disabled || locked }}
        testID={`${testID}-${value ? "main" : "secondary"}`}
        disabled={disabled || locked}
        onPress={() => onChange(value)}
        style={[styles.option, on && { backgroundColor: c.surface, boxShadow: toBoxShadow(theme.shadow) }, locked && styles.locked]}
      >
        <Text style={[styles.text, { color: on ? c.text : c.textMuted }]}>{text}</Text>
      </Pressable>
    );
  };
  return (
    <View accessibilityLabel={`Rola: ${label}`} style={[styles.root, { backgroundColor: c.surface2 }]}>
      {option(true, "Główna")}
      {option(false, "Dodatkowa")}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 12 },
  option: { flex: 1, minHeight: 36, borderRadius: 10, alignItems: "center", justifyContent: "center" },
  locked: { opacity: 0.5 },
  text: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
});
