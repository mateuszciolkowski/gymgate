import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "@/ui";

/** One row of the settings lists (PWA SettingsRow): icon, label, optional description, chevron; without onPress it is plain info. */
export function Row({ icon, label, desc, onPress, testID, danger, disabled, chevron = true }: { icon: ReactNode; label: string; desc?: string; onPress?: () => void; testID: string; danger?: boolean; disabled?: boolean; chevron?: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "text"}
      accessibilityLabel={desc ? `${label}. ${desc}` : label}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow), opacity: disabled ? 0.5 : 1 }]}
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

/** A titled group of settings rows (PWA SettingsSection). */
export function SettingsSection({ title, children }: { title: string; children: ReactNode }) {
  const { theme } = useTheme();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: theme.colors.textMuted }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  section: { gap: 10, marginTop: 8 },
  sectionTitle: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 44, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  rowDesc: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
});
