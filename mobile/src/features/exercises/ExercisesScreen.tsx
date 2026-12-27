import { useRouter } from "expo-router";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Icon, tourTarget } from "@/ui";
import { pwaBarlow, useTheme } from "@/theme";
import { ExerciseList } from "./ExerciseList";

/** Exercises tab (PWA ExercisesScreen): a tap on a card opens the exercise screen. */
export function ExercisesScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const router = useRouter();
  // The narrowest phones have no room for both words beside the title (PWA ExercisesScreen).
  const { width } = useWindowDimensions();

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
          <View {...tourTarget("newex")}>
          <Button
            testID="exercise-add"
            variant="secondary"
            accessibilityLabel="Nowe ćwiczenie"
            icon={<Icon name="plusLines" size={15} strokeWidth={2.5} color={c.text} />}
            onPress={() => router.push("/exercise-new")}
          >
            {width < 360 ? "Nowe" : "Nowe ćwiczenie"}
          </Button>
          </View>
        </View>
      }
      onSelect={(id) => router.push({ pathname: "/stats-exercise", params: { id } })}
    />
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingBottom: 16 },
  title: { fontFamily: pwaBarlow[800], fontSize: 30, lineHeight: 34, letterSpacing: -0.75 },
});
