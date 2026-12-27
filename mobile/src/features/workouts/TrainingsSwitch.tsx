import { useRouter } from "expo-router";
import { StyleSheet, View } from "react-native";
import { Segments, tourTarget, useTourPress } from "@/ui";

const VIEWS = [
  { id: "trainings", label: "Treningi" },
  { id: "stats", label: "Statystyki" },
] as const;

/**
 * "Treningi | Statystyki" on top of the Historia tab (ADR 057, 063): the two screens stay separate routes and this strip
 * switches between them, in the theme's tab look (pill, underline or boxes) without the accent fill in the "pill" themes (ADR 078). Same as the PWA's TrainingsSwitch.
 */
export function TrainingsSwitch({ value }: { value: "trainings" | "stats" }) {
  const router = useRouter();
  useTourPress("stats", value === "stats" ? null : () => router.navigate("/stats"));
  return (
    <View style={styles.wrap}>
      <Segments quiet testID="trainings-switch" options={VIEWS.map((v) => (v.id === "stats" && value !== "stats" ? { ...v, props: tourTarget("stats") } : v))} value={value} onChange={(id) => router.navigate(`/${id}`)} />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingTop: 16, paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
});
