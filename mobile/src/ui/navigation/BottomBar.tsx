import { BlurView } from "expo-blur";
import { GlassView, isGlassEffectAPIAvailable } from "expo-glass-effect";
import { useState, type ReactNode } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { Enter } from "../motion";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "../icons";
import { stepOfTab } from "@/domain/tour";
import { BAR_TABS, type TabId } from "./tabs";
import { tourTarget } from "./tourTargets";

interface BottomBarProps {
  activeTab: TabId | null;
  onTabPress: (tab: TabId) => void;
  onAddWorkout: () => void;
  workoutPill?: ReactNode;
}

/**
 * Space under a floating bottom bar. The iPhone inset (34) is 14 more than the home indicator needs, and with the whole
 * of it the bar stood too high (#722). Android keeps its inset: the system buttons fill all of it.
 */
export function barGap(bottomInset: number): number {
  return Platform.OS === "ios" ? Math.max(8, bottomInset - 14) : Math.max(8, bottomInset);
}

/** Bottom padding that keeps scrollable content clear of the floating bar (56 bar + 11 of the centre button above it + the space under it + 23 gap). */
export function useBarClearance(): number {
  return 90 + barGap(useSafeAreaInsets().bottom);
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
  const { style: navStyle, indicator } = theme.nav;
  const flat = navStyle === "bar";
  // Statystyki are a view of Treningi (ADR 057).
  const slot = activeTab === "stats" ? "trainings" : activeTab;
  // Where each tab stands in the bar, so the mark can travel between them (#613); nothing travels before that is measured.
  const [sides, setSides] = useState<Record<string, number>>({});
  const [items, setItems] = useState<Record<string, { x: number; width: number }>>({});
  const place = (id: TabId | null) => {
    const item = id ? items[id] : undefined;
    const side = sides[BAR_TABS.findIndex((t) => t.id === id) < 2 ? "left" : "right"];
    return item && side !== undefined ? { left: side + item.x, width: item.width } : null;
  };
  const [mark, setMark] = useState<{ at: TabId | null; from: TabId | null }>({ at: slot, from: null });
  if (mark.at !== slot) setMark({ at: slot, from: mark.at });
  const here = place(slot);
  const before = place(mark.from);
  const travel = here && before ? { x: before.left - here.left } : {};
  const moves = { from: travel, ms: 340, fade: 0, spring: true, play: false, replay: slot } as const;
  // The mark drawn inside a tab appears with it, so there it plays when it is first drawn.
  const arrives = { ...moves, play: before !== null };
  const renderTab = (tab: (typeof BAR_TABS)[number], index: number) => {
    const active = slot === tab.id;
    // The glass is lighter than the theme background, so the muted colour would be hard to read on it.
    let color = active ? c.a2 : hasGlass ? c.text : c.textMuted;
    let iconColor = color;
    const mark = active ? indicator : "color";
    if (mark === "fill") color = iconColor = c.onAccent;
    // Plates: the bar's five slots (centre button = 3) take the plate colours in order.
    const stop = stepOfTab(tab.id);
    const plate = mark === "plates" ? PLATES[index < 2 ? index : index + 1] : null;
    if (plate) iconColor = plate.fg;
    return (
      <Pressable
        key={tab.id}
        {...(stop && tourTarget(stop))}
        accessibilityRole="tab"
        accessibilityLabel={tab.label}
        accessibilityState={{ selected: active }}
        testID={`bar-tab-${tab.id}`}
        onPress={() => onTabPress(tab.id)}
        onLayout={(e) => {
          const { x, width } = e.nativeEvent.layout;
          setItems((all) => (all[tab.id]?.x === x && all[tab.id]?.width === width ? all : { ...all, [tab.id]: { x, width } }));
        }}
        style={({ pressed }) => [
          barStyles.item,
          mark === "fill" && [styles.fill, { borderRadius: theme.radii.sm }, !here && { backgroundColor: c.a1 }],
          { transform: [{ scale: pressed ? 0.95 : 1 }] },
        ]}
      >
        {mark === "underline" ? (
          <Enter {...arrives} testID="bar-indicator-underline" style={[styles.underline, { top: flat ? -6 : 0, backgroundColor: c.a1 }]} />
        ) : null}
        <View>
          {plate ? <Enter {...arrives} testID="bar-indicator-plate" style={[styles.plate, { backgroundColor: plate.bg }]} /> : null}
          <Icon name={tab.icon} size={20} strokeWidth={active ? 2.3 : 1.8} color={iconColor} />
        </View>
        <BarLabel color={color}>{tab.label}</BarLabel>
        {mark === "dot" ? <Enter {...arrives} testID="bar-indicator-dot" style={[styles.dot, { backgroundColor: c.a1 }]} /> : null}
      </Pressable>
    );
  };
  return (
    <View
      pointerEvents="box-none"
      accessibilityRole="tablist"
      style={[styles.outer, flat ? styles.outerFlat : { paddingBottom: barGap(insets.bottom) }]}
    >
      <View style={flat ? styles.shadowFlat : [styles.shadow, { boxShadow: toBoxShadow(theme.shadowElevated) }]}>
        <View
          testID={flat ? "bar-flat" : undefined}
          style={
            flat
              ? [styles.bar, styles.barFlat, { borderTopColor: c.borderMed, paddingBottom: Platform.OS === "ios" ? Math.max(5, insets.bottom - 14) : 5 + insets.bottom }]
              : [styles.bar, { borderColor: hasGlass ? "transparent" : c.borderMed }]
          }
        >
          {/* Only the background is clipped to the pill; the centre button sticks out above it (#265). */}
          {hasGlass ? (
            <GlassView testID="bar-glass" colorScheme={isDark ? "dark" : "light"} style={[StyleSheet.absoluteFill, styles.background, flat && styles.square]} />
          ) : (
            <View style={[StyleSheet.absoluteFill, styles.background, flat && styles.square]}>
              <BlurView intensity={40} tint={isDark ? "dark" : "light"} style={StyleSheet.absoluteFill} />
              <View style={[StyleSheet.absoluteFill, { backgroundColor: c.navBg }]} />
            </View>
          )}
          {here && (indicator === "fill" || indicator === "color") ? (
            <Enter
              {...moves}
              pointerEvents="none"
              testID="bar-mark"
              style={[
                styles.mark,
                indicator === "fill"
                  ? { left: here.left, width: here.width, borderRadius: theme.radii.sm, backgroundColor: c.a1 }
                  : { left: here.left - MARK_SIDE, width: here.width + 2 * MARK_SIDE, backgroundColor: hasGlass ? c.borderMed : c.surface2 },
              ]}
            />
          ) : null}
          <View style={styles.side} onLayout={(e) => setSides(sideAt("left", e.nativeEvent.layout.x))}>{BAR_TABS.slice(0, 2).map((t, i) => renderTab(t, i))}</View>
          {workoutPill ?? (
            <Pressable
              {...tourTarget("train")}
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
          <View style={styles.side} onLayout={(e) => setSides(sideAt("right", e.nativeEvent.layout.x))}>{BAR_TABS.slice(2).map((t, i) => renderTab(t, i + 2))}</View>
        </View>
      </View>
    </View>
  );
}

/** The quiet mark is this much wider than the tab on each side. */
const MARK_SIDE = 8;
const sideAt = (side: "left" | "right", x: number) => (all: Record<string, number>) => (all[side] === x ? all : { ...all, [side]: x });

/** Plate colours (Talerze theme, nav indicator `plates`) by bar slot: red, blue, yellow, green, white. */
const PLATES = [
  { bg: "#D7263D", fg: "#FFFFFF" },
  { bg: "#1F5FBF", fg: "#FFFFFF" },
  { bg: "#F2C230", fg: "#111111" },
  { bg: "#2BA84A", fg: "#FFFFFF" },
  { bg: "#F5F5F0", fg: "#111111" },
] as const;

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
  // Nav style `bar` (crazy themes): full width, glued to the bottom, a top rule instead of the pill outline.
  outerFlat: { paddingHorizontal: 0, paddingBottom: 0 },
  shadow: { width: "100%", maxWidth: 448, borderRadius: 999 },
  shadowFlat: { width: "100%" },
  barFlat: { borderRadius: 0, borderWidth: 0, borderTopWidth: 1 },
  square: { borderRadius: 0 },
  mark: { position: "absolute", top: 5, height: 44, borderRadius: 999 },
  fill: { paddingHorizontal: 8 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  underline: { position: "absolute", left: 0, right: 0, height: 2 },
  plate: { position: "absolute", width: 36, height: 36, borderRadius: 18, top: -8, left: -8 },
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
