import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fonts, useTheme } from "@/theme";
import { Icon } from "@/ui";

interface Props {
  /** Name of the next plan exercise. */
  nextName: string;
  onAdd: () => void;
  onSkip: () => void;
  /** Under the exercise being done: no highlight, the list sets the gap (ADR 090). */
  quiet?: boolean;
}

/** "Kolejne z planu" banner with "Pomiń", only while a plan exercise is missing (ADR 076, 090, PWA PlanBanner). */
export function PlanBanner({ nextName, onAdd, onSkip, quiet = false }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View testID={quiet ? "plan-banner-quiet" : "plan-banner"} style={[styles.banner, !quiet && styles.top, { borderColor: quiet ? c.border : c.activeBorder, backgroundColor: c.surface }]}>
      <View style={styles.row}>
        <Pressable accessibilityRole="button" testID="plan-add-next" onPress={onAdd} style={styles.add}>
          <Text style={[styles.badge, { backgroundColor: c.activeBg, color: c.activeBorder }]}>Kolejne z planu</Text>
          <Text numberOfLines={2} style={[styles.name, { color: c.text }]}>
            {nextName}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" testID="plan-skip" onPress={onSkip} style={[styles.skip, { backgroundColor: c.surface2, borderLeftColor: c.border }]}>
          <Icon name="skip" size={13} strokeWidth={2.5} color={c.textMuted} />
          <Text style={[styles.skipText, { color: c.textMuted }]}>Pomiń</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  top: { marginBottom: 12 },
  row: { flexDirection: "row" },
  add: { flex: 1, minWidth: 0, alignItems: "flex-start", gap: 4, paddingHorizontal: 14, paddingVertical: 10 },
  badge: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, overflow: "hidden" },
  name: { flexShrink: 1, fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  skip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 14, borderLeftWidth: 1 },
  skipText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
});
