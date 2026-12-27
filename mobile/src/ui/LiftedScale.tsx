import { useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Path, Rect } from "react-native-svg";
import { bigWeight, weigh, weighable } from "@/domain/liftedKg";
import { THING_SHAPES } from "@/domain/thingShapes";
import type { WeightUnit } from "@/domain/weightUnit";
import { fonts, pwaBarlow, tabularNums, typeScale, useTheme } from "@/theme";
import { Icon } from "./icons";

const Shape = ({ id, width, color }: { id: keyof typeof THING_SHAPES; width: number; color: string }) => (
  <Svg viewBox="0 0 64 48" width={width} height={width * 0.75}>
    <Path d={THING_SHAPES[id]} fill={color} fillRule="evenodd" />
  </Svg>
);

const Barbell = ({ color }: { color: string }) => (
  <Svg viewBox="0 0 64 48" width={64} height={48}>
    <Rect x={1} y={22} width={62} height={4} rx={2} fill={color} />
    <Rect x={8} y={14} width={5} height={20} rx={2} fill={color} />
    <Rect x={14.5} y={7} width={7} height={34} rx={2.5} fill={color} />
    <Rect x={42.5} y={7} width={7} height={34} rx={2.5} fill={color} />
    <Rect x={51} y={14} width={5} height={20} rx={2} fill={color} />
  </Svg>
);

/** Degrees of the beam at full tilt; its ends are 88 px from the middle. */
const MAX_ANGLE = 13;
const drop = (tilt: number) => {
  "worklet";
  return Math.sin((-tilt * MAX_ANGLE * Math.PI) / 180) * 88;
};

/** Scale with the lifted kilograms on one pan and a thing on the other (#598, ADR 119, PWA LiftedScale). A tap below puts another thing on it. */
export function LiftedScale({ kg, unit }: { kg: number; unit: WeightUnit }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const [picked, setPicked] = useState<string>();
  const { thing, count, tilt, text } = weigh(kg, unit, picked);
  const reduced = useReducedMotion();
  const now = useSharedValue(0);
  useEffect(() => {
    now.set(reduced ? tilt : withTiming(tilt, { duration: 600, easing: Easing.bezier(0.22, 1, 0.36, 1) }));
  }, [now, reduced, tilt]);
  const mine = useAnimatedStyle(() => ({ transform: [{ translateY: -drop(now.get()) }] }));
  const other = useAnimatedStyle(() => ({ transform: [{ translateY: drop(now.get()) }] }));
  const beam = useAnimatedStyle(() => ({ transform: [{ rotate: `${-now.get() * MAX_ANGLE}deg` }] }));
  const pan = (style: typeof mine, drawing: ReactNode, label: string) => (
    <Animated.View style={[styles.pan, style]}>
      {drawing}
      <View style={[styles.plate, { backgroundColor: c.textMuted }]} />
      <Text numberOfLines={1} style={[styles.weight, tabularNums, { color: c.text }]}>{label}</Text>
    </Animated.View>
  );
  return (
    <View testID="lifted-scale">
      <Text testID="lifted-text" accessibilityLiveRegion="polite" style={[styles.text, display(800), { color: c.text }]}>{text}</Text>
      <View style={styles.scale} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <View style={styles.pans}>
          {pan(mine, <Barbell color={c.a1} />, bigWeight(kg, unit))}
          {pan(other, <Shape id={thing.id} width={64} color={c.textSub} />, `${count > 1 ? `${count} × ` : ""}${bigWeight(thing.kg, unit)}`)}
        </View>
        <Animated.View style={[styles.beam, { backgroundColor: c.textMuted }, beam]} />
        <Svg style={styles.stand} width={32} height={37} viewBox="0 0 32 37">
          <Path d="M16 0 24 33H32V37H0V33H8Z" fill={c.textMuted} />
        </Svg>
      </View>
      <View style={styles.things}>
        {weighable(kg).map((t) => {
          const on = t.id === thing.id;
          return (
            <Pressable
              key={t.id}
              testID={`lifted-thing-${t.id}`}
              accessibilityRole="button"
              accessibilityLabel={t.one}
              accessibilityState={{ selected: on }}
              onPress={() => setPicked(t.id)}
              style={[styles.thing, { backgroundColor: on ? c.tagBg : c.surface2, borderColor: on ? c.a1 : "transparent" }]}
            >
              <Shape id={t.id} width={30} color={on ? c.a2 : c.textSub} />
            </Pressable>
          );
        })}
      </View>
      <Text style={[styles.note, { color: c.textMuted }]}>Ciężar × powtórzenia. Wagi rzeczy są przybliżone.</Text>
    </View>
  );
}

/** Quiet button in the summary of a finished workout; the scale opens under it (PWA LiftedToggle). Nothing without load. */
export function LiftedToggle({ kg }: { kg: number }) {
  const c = useTheme().theme.colors;
  const [open, setOpen] = useState(false);
  if (kg <= 0) return null;
  return (
    <View>
      <Pressable
        testID="lifted-toggle"
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={[styles.toggle, { backgroundColor: c.surface, borderColor: c.border }]}
      >
        <Text style={[styles.toggleText, { color: c.text }]}>Przerzucone</Text>
        <Text style={[styles.toggleValue, tabularNums, { color: c.textSub }]}>{bigWeight(kg, "kg")}</Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="chevronDown" color={c.text} />
        </View>
      </Pressable>
      {open ? (
        <View style={[styles.panel, { backgroundColor: c.surface, borderColor: c.border }]}>
          <LiftedScale kg={kg} unit="kg" />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 25, textAlign: "center" },
  scale: { width: 264, height: 136, marginTop: 24, alignSelf: "center" },
  pans: { flexDirection: "row", justifyContent: "space-between" },
  pan: { width: 128, alignItems: "center" },
  plate: { width: 92, height: 6, borderRadius: 3, marginTop: 4 },
  weight: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19, marginTop: 6 },
  beam: { position: "absolute", left: 44, top: 96, width: 176, height: 6, borderRadius: 3 },
  stand: { position: "absolute", left: 116, top: 99 },
  things: { flexDirection: "row", justifyContent: "center", gap: 6, marginTop: 20 },
  thing: { flex: 1, maxWidth: 52, height: 44, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  note: { fontFamily: fonts.dmSans[400], fontSize: typeScale.label, textAlign: "center", marginTop: 12 },
  toggle: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1 },
  toggleText: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 14 },
  toggleValue: { fontFamily: fonts.dmSans[600], fontSize: 14 },
  panel: { marginTop: 8, borderRadius: 16, borderWidth: 1, padding: 16 },
});
