import { StyleSheet, View } from "react-native";
import { loadRestSeconds } from "@/features/settings/progressionStore";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Button } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { acceptRestOffer, dismissRestOffer, useRestOffer } from "./restTimerStore";

/**
 * The rest timer offered once per device, after the first saved set (ADR 076, PWA RestOfferBar). It sits above the action
 * bar and blocks nothing: the next set, an answer or leaving the workout takes it away for good.
 */
export function RestOfferBar({ workoutId }: { workoutId: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const offer = useRestOffer();
  if (offer?.workoutId !== workoutId) return null;
  return (
    <View testID="rest-offer" accessibilityLiveRegion="polite" style={[styles.card, { backgroundColor: c.navBg, borderColor: c.borderMed, boxShadow: toBoxShadow(theme.shadowElevated) }]}>
      <Text style={[styles.title, { color: c.text }]}>Odliczać przerwę po serii?</Text>
      <Text style={[styles.detail, { color: c.textSub }]}>{loadRestSeconds()} sekund, na końcu wibracja. Zmienisz to w ustawieniach treningu.</Text>
      <View style={styles.row}>
        <Button variant="secondary" testID="rest-offer-no" onPress={dismissRestOffer} style={styles.flex}>
          Nie, dzięki
        </Button>
        <Button testID="rest-offer-yes" onPress={() => acceptRestOffer()} style={styles.flex}>
          Włącz timer
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", maxWidth: 448, borderRadius: 16, borderWidth: 1, padding: 12, marginBottom: 8 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  detail: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  row: { flexDirection: "row", gap: 8, marginTop: 10 },
  flex: { flex: 1 },
});
