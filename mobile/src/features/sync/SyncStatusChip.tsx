import { StyleSheet, Text, View } from "react-native";
import { syncStatus } from "@/domain/syncStatus";
import { fonts, useTheme } from "@/theme";

/**
 * Sync status chip (#211), same text as the PWA SyncStatusChip: "Zsynchronizowano", "N zmian czeka" or "Offline".
 * Pure view: `pending` comes from the sync engine state, `online` from the connectivity state of SyncProvider.
 */
export function SyncStatusChip({ pending, online }: { pending: number; online: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const status = syncStatus(pending, online);
  const tone = status.kind === "synced" ? { bg: c.tagBg, fg: c.tagText } : { bg: c.activeBg, fg: c.activeBorder };
  return (
    <View
      testID="sync-status-chip"
      accessible
      accessibilityLiveRegion="polite"
      accessibilityLabel={`Stan synchronizacji: ${status.label}`}
      style={[styles.chip, { backgroundColor: tone.bg }]}
    >
      <View style={[styles.dot, { backgroundColor: tone.fg }]} />
      <Text style={[styles.text, { color: tone.fg }]}>{status.label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  text: { fontFamily: fonts.dmSans[600], fontSize: 11, lineHeight: 16.5 },
});
