import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useAction, useDb, useSync } from "@/providers";
import { describeIssue, discardIssue, discardNeedsResync, groupIssues, retryIssue, type SyncIssue } from "@/sync";
import { fonts, useTheme } from "@/theme";
import { HIT_SLOP } from "@/ui/touch";

/**
 * Rejected changes (PLAN 5.6), in the style of the PWA SyncFailureBanner: "{akcja} {obiekt}" lines, "Ponów" and "Zamknij".
 * Tapping the lines shows the server's reasons and offers to drop the local changes. "Zamknij" only hides the banner.
 */
export function SyncIssuesBanner({ issues, online, onHide }: { issues: SyncIssue[]; online: boolean; onHide: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { db } = useDb();
  const act = useAction();
  const { engine } = useSync();
  const discardAll = () => {
    issues.forEach((i) => discardIssue(db, i.id));
    if (issues.some(discardNeedsResync)) void engine?.resync();
  };

  const groups = groupIssues(issues);
  const lines = [...new Set(groups.map((g) => (g.kind === "single" ? describeIssue(g.issues[0]!) : g.message)))];

  const retry = () => {
    // In the order they were made: a workout before its exercises and sets.
    const again = groups.filter((g) => g.kind === "single").flatMap((g) => g.issues).sort((a, b) => a.id - b.id);
    for (const i of again) act((ctx) => retryIssue(ctx, i.id));
    for (const g of groups) if (g.kind !== "single") g.issues.forEach((i) => discardIssue(db, i.id));
  };
  const showDetails = () =>
    Alert.alert(
      "Nie udało się wysłać zmian",
      groups.map((g) => `${g.kind === "single" ? describeIssue(g.issues[0]!) : "Usunięto na serwerze"}: ${g.message}`).join("\n\n"),
      [
        { text: "Zostaw", style: "cancel" },
        { text: "Odrzuć zmiany", style: "destructive", onPress: discardAll },
      ],
    );

  return (
    <View testID="issues-banner" style={[styles.row, { backgroundColor: c.activeBg, borderBottomColor: c.activeBorder }]}>
      <Pressable accessibilityRole="button" testID="issues-details" onPress={showDetails} style={styles.main}>
        <Text style={[styles.head, { color: c.activeBorder }]}>Nie udało się wysłać:</Text>
        {lines.map((l) => (
          <Text key={l} style={[styles.line, { color: c.textSub }]}>
            · {l}
          </Text>
        ))}
      </Pressable>
      <View style={styles.actions}>
        <Pressable hitSlop={HIT_SLOP} accessibilityRole="button" testID="issues-retry" disabled={!online} onPress={retry}>
          <Text style={[styles.action, { color: c.activeBorder, opacity: online ? 1 : 0.4 }]}>Ponów</Text>
        </Pressable>
        <Pressable hitSlop={HIT_SLOP} accessibilityRole="button" testID="issues-close" onPress={onHide}>
          <Text style={[styles.close, { color: c.textMuted }]}>Zamknij</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1 },
  main: { flex: 1, minWidth: 0 },
  head: { fontFamily: fonts.dmSans[600], fontSize: 12, lineHeight: 18 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  actions: { flexDirection: "row", gap: 12, marginTop: 2 },
  action: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  close: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 18 },
});
