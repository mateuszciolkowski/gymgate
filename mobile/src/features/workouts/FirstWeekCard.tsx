import { StyleSheet, View } from "react-native";
import { cardShape, fonts, useTheme } from "@/theme";
import { Button, Invite } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

const DAYS = ["pn", "wt", "śr", "cz", "pt", "sb", "nd"];

/** Historia and Statystyki before the first finished workout (ADR 141, PWA FirstWeekCard): the week to fill, with today marked. */
export function FirstWeekCard({ onStart }: { /** Missing while a workout is in progress. */ onStart?: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const today = (new Date().getDay() + 6) % 7;
  return (
    <View testID="first-week" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      <Invite title="Twój pierwszy tydzień" text="Po każdym treningu zapełni się jeden dzień, a tu zobaczysz serie, czas i rekordy.">
        <View style={styles.week} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {DAYS.map((day, i) => (
            <View key={day} style={styles.day}>
              <View style={[styles.dot, i === today ? { borderColor: c.a1, backgroundColor: c.tagBg } : { borderColor: c.surface3, borderStyle: "dashed" }]} />
              <Text style={[i === today ? styles.today : styles.name, { color: i === today ? c.text : c.textMuted }]}>{day}</Text>
            </View>
          ))}
        </View>
        {onStart ? (
          <Button size="lg" fullWidth testID="first-week-start" onPress={onStart}>
            Zacznij pierwszy trening
          </Button>
        ) : null}
      </Invite>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 24 },
  week: { flexDirection: "row", gap: 6, maxWidth: 420 },
  day: { flex: 1, alignItems: "center", gap: 4 },
  dot: { width: "100%", aspectRatio: 1, borderRadius: 999, borderWidth: 2 },
  name: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  today: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18 },
});
