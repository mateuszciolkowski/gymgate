import { BlurView } from "expo-blur";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "../icons";
import { BAR_TABS, type TabId } from "./tabs";

interface BottomBarProps {
  activeTab: TabId | null;
  onTabPress: (tab: TabId) => void;
  onAddWorkout: () => void;
  workoutPill?: ReactNode;
}

/** Bottom padding that keeps scrollable content clear of the floating bar (56 bar + 11 of the centre button above it + safe area + 23 gap). */
export function useBarClearance(): number {
  return 90 + Math.max(16, useSafeAreaInsets().bottom);
}

/** Caption under a bar icon. The bar has a fixed height and five columns, so the text does not scale with the system font. */
export function BarLabel({ children, color }: { children: string; color: string }) {
  return (
    <Text numberOfLines={1} allowFontScaling={false} style={[styles.label, { color }]}>
      {children}
    </Text>
  );
}

/**
 * Background of the bar: the system Liquid Glass on iOS 26+ (#155), the blur with the theme colour elsewhere.
 * The glass draws its own edge, so it needs no border.
 */
const hasGlass = isGlassEffectAPIAvailable();

/** Floating pill bar (PWA BottomNavigation): two labelled tabs, the centre "Trenuj" or the running timer, two tabs (#248). */
export function BottomBar({
  activeTab,
  onTabPress,
  onAddWorkout,
  workoutPill,
}: BottomBarProps) {
  const { theme, isDark } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const renderTab = (tab: (typeof BAR_TABS)[number]) => {
    const active = activeTab === tab.id;
    // The glass is lighter than the theme background, so the muted colour would be hard to read on it.
    const color = active ? c.a2 : hasGlass ? c.text : c.textMuted;
    return (
      <Pressable
        key={tab.id}
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: active }}
        testID={`bar-tab-${tab.id}`}
        onPress={() => onTabPress(tab.id)}
        style={({ pressed }) => [barStyles.item, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}
      >
        <Icon name={tab.icon} size={20} strokeWidth={active ? 2.3 : 1.8} color={color} />
        <BarLabel color={color}>{tab.label}</BarLabel>
      </Pressable>
    );
  };
  return (
    <View
      pointerEvents="box-none"
      accessibilityRole="tablist"
      style={[styles.outer, { paddingBottom: Math.max(16, insets.bottom) }]}
    >
      <View style={[styles.shadow, { boxShadow: toBoxShadow(theme.shadowElevated) }]}>
        <View style={[styles.bar, { borderColor: hasGlass ? "transparent" : c.borderMed }]}>
          {/* Only the background is clipped to the pill; the centre button sticks out above it (#265). */}
          {hasGlass ? (
            <GlassView testID="bar-glass" colorScheme={isDark ? "dark" : "light"} style={[StyleSheet.absoluteFill, styles.background]} />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.background]}>
              <BlurView intensity={40} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: c.navBg }]} />
            </View>
          )}
          <View style={styles.side}>{BAR_TABS.slice(0, 2).map(renderTab)}</View>
          {workoutPill ?? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Trenuj: nowy trening"
              testID="bar-new-workout"
              onPress={onAddWorkout}
              style={({ pressed }) => [barStyles.item, barStyles.center, { transform: [{ scale: pressed ? 0.95 : 1 }] }]}
            >
              <View style={[styles.plus, { backgroundColor: c.btnBg }]}>
                <Icon name="plusLines" size={24} color={c.onAccent} />
              </View>
              <BarLabel color={c.text}>Trenuj</BarLabel>
            </Pressable>
          )}
          <View style={styles.side}>{BAR_TABS.slice(2).map(renderTab)}</View>
        </View>
      </View>
    </View>
  );
}

/** Shared with the running-workout pill, which takes the centre slot. */
export const barStyles = StyleSheet.create({
  item: { minWidth: 44, height: 44, alignItems: "center", justifyContent: "center", gap: 2 },
  center: { width: 56, height: 60, marginTop: -16, paddingBottom: 4, gap: 0, justifyContent: "flex-end" },
});

const styles = StyleSheet.create({
  outer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 8,
    paddingHorizontal: 16,
    alignItems: "center",
    zIndex: 30,
  },
  shadow: { width: "100%", maxWidth: 448, borderRadius: 999 },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  background: { borderRadius: 999, overflow: "hidden" },
  side: { flex: 1, flexDirection: "row", justifyContent: "space-around" },
  plus: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    boxShadow: [{ offsetX: 0, offsetY: 2, blurRadius: 10, color: "rgba(0,0,0,0.3)" }],
  },
  label: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 14 },
});
