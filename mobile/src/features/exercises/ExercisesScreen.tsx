import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "@/ui";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { ExerciseList } from "./ExerciseList";
import { HIT_SLOP_Y } from "@/ui/touch";

/** Exercises tab (PWA ExercisesScreen): a tap on a card opens the exercise screen. */
export function ExercisesScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const router = useRouter();

  return (
    <ExerciseList
      mode="manage"
      header={
        <View style={[styles.header, { paddingTop: insets.top + 24 }]}>
          <View>
            <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
              Ćwiczenia
            </Text>
          </View>
          <Pressable hitSlop={HIT_SLOP_Y} accessibilityRole="button" testID="exercise-add" onPress={() => router.push("/exercise-new")} style={[styles.add, { backgroundColor: c.btnBg }]}>
            <Icon name="plusLines" size={15} strokeWidth={2.5} color={c.onAccent} />
            <Text style={[styles.addText, { color: c.onAccent }]}>Nowe ćwiczenie</Text>
          </Pressable>
        </View>
      }
      onSelect={(id) => router.push({ pathname: "/stats-exercise", params: { id } })}
    />
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 16 },
  add: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  addText: { fontFamily: fonts.dmSans[700], fontSize: 13 },
  title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
});
