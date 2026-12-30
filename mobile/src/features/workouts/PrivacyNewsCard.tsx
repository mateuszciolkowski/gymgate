import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { PRIVACY_URL } from "@/api/config";
import { PRIVACY_NEWS, privacyNewsKey, privacyNewsShown } from "@/domain/privacyNews";
import { loadDeviceFlag, saveDeviceFlag } from "@/features/settings/progressionStore";
import { cardShape, fonts, useTheme } from "@/theme";
import { Button, openUrl } from "@/ui";

/** What changes in the privacy policy, on Start until "Rozumiem" (ADR 142, PWA PrivacyNewsCard). */
export function PrivacyNewsCard({ userId }: { userId: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const key = privacyNewsKey(userId);
  const [read, setRead] = useState(() => loadDeviceFlag(key));
  if (read || !privacyNewsShown(new Date())) return null;
  return (
    <View testID="privacy-news" style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{PRIVACY_NEWS.title}</Text>
      <Text style={[styles.text, { color: c.textSub }]}>{PRIVACY_NEWS.text}</Text>
      <View style={styles.actions}>
        <Button
          variant="secondary"
          testID="privacy-news-ok"
          onPress={() => {
            saveDeviceFlag(key);
            setRead(true);
          }}
        >
          Rozumiem
        </Button>
        <Button variant="ghost" testID="privacy-news-policy" onPress={() => openUrl(PRIVACY_URL)}>
          Polityka prywatności
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 24 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginTop: 4 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
});
