import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { starterPlan, type StarterWho } from "@/domain/starterPlans";
import type { WorkoutPlan } from "@/domain/types";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { Button } from "@/ui";
import { planLabel } from "@/domain/workoutDates";

interface Props {
  plans: WorkoutPlan[];
  onStart: (plan: WorkoutPlan) => void;
  onEmptyWorkout: () => void;
}

const WHO: Array<[StarterWho, string]> = [
  ["men", "Mężczyzna"],
  ["women", "Kobieta"],
];

/** Empty trainings list (#209, PWA StarterPlanCard): pick men/women, then start the built-in FBW "Trening A"; or an empty workout. */
export function StarterPlanCard({ plans, onStart, onEmptyWorkout }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [who, setWho] = useState<StarterWho | null>(null);
  const offered = WHO.filter(([w]) => starterPlan(plans, w));
  const chosen = who ? starterPlan(plans, who) : null;

  return (
    <View testID="starter-plan" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.borderMed }]}>
      <View>
        <Text style={[styles.title, display(800, true), { color: c.text }]}>Zacznij z gotowego planu</Text>
        <Text style={[styles.sub, { color: c.textSub }]}>
          {chosen
            ? `${planLabel(chosen)} · ${chosen.items.length} ćwiczeń, trening całego ciała. Cały plan zapisze się w Twoich planach.`
            : offered.length > 0
              ? "Trening całego ciała (FBW). Wybierz wersję planu."
              : "Gotowe plany pobiorą się po połączeniu z internetem. Możesz zacząć od pustego treningu."}
        </Text>
      </View>
      {offered.length > 0 ? (
        chosen ? (
          <View style={styles.row}>
            <Button variant="secondary" size="lg" testID="starter-back" onPress={() => setWho(null)}>
              Wróć
            </Button>
            <View style={styles.grow}>
              <Button size="lg" fullWidth testID="starter-start" onPress={() => onStart(chosen)}>
                Rozpocznij
              </Button>
            </View>
          </View>
        ) : (
          <View style={styles.row}>
            {offered.map(([w, label]) => (
              <View key={w} style={styles.grow}>
                <Button variant="secondary" size="lg" fullWidth testID={`starter-${w}`} onPress={() => setWho(w)}>
                  {label}
                </Button>
              </View>
            ))}
          </View>
        )
      ) : null}
      <Button variant="ghost" fullWidth testID="starter-empty" onPress={onEmptyWorkout}>
        Pusty trening
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 20, gap: 12, marginBottom: 12 },
  title: { fontFamily: pwaBarlow[800], fontSize: 20 },
  sub: { fontFamily: fonts.dmSans[400], fontSize: 13, marginTop: 4 },
  row: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
});
