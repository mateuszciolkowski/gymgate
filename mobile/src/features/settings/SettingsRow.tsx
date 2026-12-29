import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { RowGroup, useGroupedRow } from "@/ui/rowGroup";

/** One row of the settings lists (PWA SettingsRow): icon, label, optional description, chevron; without onPress it is plain info. */
export function Row({ icon, label, desc, onPress, testID, danger, disabled, chevron = true }: { icon: ReactNode; label: string; desc?: string; onPress?: () => void; testID: string; danger?: boolean; disabled?: boolean; chevron?: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const grouped = useGroupedRow();
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={desc ? `${label}. ${desc}` : label}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }, grouped, disabled && styles.disabled]}
    >
      <View style={[styles.rowIcon, { backgroundColor: danger ? "rgba(239,68,68,0.12)" : c.surface2 }]}>{icon}</View>
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[styles.rowLabel, { color: danger ? c.error : c.text }]}>
          {label}
        </Text>
        {desc ? (
          <Text numberOfLines={1} style={[styles.rowDesc, { color: c.textMuted }]}>
            {desc}
          </Text>
        ) : null}
      </View>
      {chevron ? <Icon name="chevronRight" size={15} color={c.textMuted} /> : null}
    </Pressable>
  );
}

/** Settings rows and switches that belong together, as one card (ADR 139, PWA SettingsSection). */
export function SettingsSection({ title, children }: { title?: string; children: ReactNode }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={styles.section}>
      {title ? (
        <Text accessibilityRole="header" style={[styles.sectionTitle, { color: c.textMuted }]}>
          {title}
        </Text>
      ) : null}
      <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
        <View style={styles.rows}>
          <RowGroup.Provider value>{children}</RowGroup.Provider>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  disabled: { opacity: 0.5 },
  section: { gap: 8, marginTop: 8 },
  sectionTitle: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5, paddingHorizontal: 4 },
  card: { borderRadius: 16, borderWidth: 1 },
  // The first row's line goes out over the edge.
  rows: { borderRadius: 15, overflow: "hidden", marginTop: -StyleSheet.hairlineWidth },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 44, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  rowDesc: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
});
