import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Icon } from "@/ui";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { ExerciseList } from "./ExerciseList";

/** Exercises tab (PWA ExercisesScreen): a tap on a card opens the exercise screen. */
export function ExercisesScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ExerciseList
      mode="manage"
      header={
        <View style={[styles.header, { paddingTop: insets.top + 24 }]}>
          <View>
            <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
              Ćwiczenia
            </Text>
          </View>
          <Button
            testID="exercise-add"
            icon={<Icon name="plusLines" size={15} strokeWidth={2.5} color={c.onAccent} />}
            onPress={() => router.push("/exercise-new")}
          >
            Nowe ćwiczenie
          </Button>
        </View>
      }
      onSelect={(id) => router.push({ pathname: "/stats-exercise", params: { id } })}
      footer={
        <Pressable
          accessibilityRole="button"
          testID="open-gym-weights"
          onPress={() => router.push("/gym-weights")}
          style={[styles.entry, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}
        >
          <View style={styles.entryText}>
            <Text style={[styles.entryTitle, display(700, true), { color: c.text }]}>Ciężary na siłowniach</Text>
            <Text style={[styles.entryHint, { color: c.textMuted }]}>Co i ile podnosisz na każdej siłowni</Text>
          </View>
          <Icon name="chevronRight" size={16} strokeWidth={2} color={c.textMuted} />
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 16 },
  entry: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, gap: 12 },
  entryText: { flex: 1, minWidth: 0 },
  entryTitle: { fontFamily: pwaBarlow[700], fontSize: 15, lineHeight: 20 },
  entryHint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
});
