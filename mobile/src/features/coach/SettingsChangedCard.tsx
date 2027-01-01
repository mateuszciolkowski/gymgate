import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { settingsLines } from "@/domain/personSettings";
import { fonts, useTheme } from "@/theme";
import { Button } from "@/ui";
import { useSettingsNotices } from "./coachStore";

const SHOWN = 4;

/** "Trener zmienił ustawienia" on Start (ADR 174, PWA SettingsChangedCard): what changed in short lines; the settings already work. */
export function SettingsChangedCard() {
  const c = useTheme().theme.colors;
  const { notices, accept } = useSettingsNotices();
  const [all, setAll] = useState(false);
  if (notices.length === 0) return null;
  const lines = notices.flatMap((n) => settingsLines(n.changes));
  const hidden = all ? 0 : Math.max(0, lines.length - SHOWN);
  return (
    <View testID="coach-settings-change" style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
          Trener zmienił ustawienia
        </Text>
        <Text style={[styles.small, { color: c.textSub }]}>{notices[0]!.coachName}</Text>
      </View>
      <View style={styles.lines}>
        {lines.slice(0, lines.length - hidden).map((line, i) => (
          <Text key={i} style={[styles.line, { color: c.text }]}>
            {line}
          </Text>
        ))}
        <Text style={[styles.small, { color: c.textMuted }]}>Zmienisz to w Ustawieniach.</Text>
      </View>
      <View style={styles.buttons}>
        {hidden > 0 ? (
          <View style={styles.button}>
            <Button testID="coach-settings-all" variant="secondary" fullWidth onPress={() => setAll(true)}>
              {`Pokaż resztę (${hidden})`}
            </Button>
          </View>
        ) : null}
        <View style={styles.button}>
          <Button testID="coach-accept-settings" fullWidth onPress={accept}>
            Akceptuj
          </Button>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 14, marginBottom: 24 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 22.5 },
  small: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  lines: { gap: 4 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20 },
  buttons: { flexDirection: "row", gap: 10 },
  button: { flex: 1 },
});
