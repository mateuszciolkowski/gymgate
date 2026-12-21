import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "@/ui/touch";

const VIEWS = [
  { id: "trainings", label: "Treningi" },
  { id: "stats", label: "Statystyki" },
] as const;

/**
 * "Treningi | Statystyki" on top of the Historia tab (ADR 057, 063): the two screens stay separate routes and this strip
 * switches between them, in the theme's tab look (pill, underline or boxes) like the exercise tabs. Same as the PWA's TrainingsSwitch.
 */
export function TrainingsSwitch({ value }: { value: "trainings" | "stats" }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  return (
    <View style={styles.wrap}>
      <View
        accessibilityRole="tablist"
        testID="trainings-switch"
        style={[styles.tabs, theme.tabs === "pill" ? { backgroundColor: c.surface2 } : theme.tabs === "boxed" ? styles.boxed : styles.underline]}
      >
        {VIEWS.map((v) => {
          const on = v.id === value;
          const look =
            theme.tabs === "underline"
              ? { borderBottomWidth: 2, borderRadius: 0, borderColor: on ? c.a1 : "transparent" }
              : theme.tabs === "boxed"
                ? { borderWidth: 1, borderRadius: theme.radii.sm, borderColor: on ? c.a1 : c.borderMed, backgroundColor: on ? c.a1 : "transparent" }
                : on && { backgroundColor: c.a1 };
          const color = theme.tabs === "underline" ? (on ? c.a2 : c.textSub) : on ? c.onAccent : c.textMuted;
          return (
            <Pressable
              key={v.id}
              hitSlop={HIT_SLOP_Y}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              testID={`trainings-switch-${v.id}`}
              onPress={() => !on && router.navigate(`/${v.id}`)}
              style={[styles.tab, look]}
            >
              <Text style={[styles.label, { color }]}>{v.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 16, paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
  tabs: { flexDirection: "row", padding: 2, borderRadius: 8 },
  boxed: { padding: 0, gap: 6 },
  underline: { padding: 0, borderRadius: 0 },
  tab: { flex: 1, alignItems: "center", minHeight: 36, justifyContent: "center", paddingVertical: 6, borderRadius: 8 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18 },
});
