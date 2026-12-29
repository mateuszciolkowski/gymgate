import { Children, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";

/** Every animation of the app that says what just happened (#613): only position, scale and opacity, none with "reduce motion". */
export const EASE_OUT = Easing.bezier(0.16, 1, 0.3, 1);
/** A small overshoot, for things that land: a tick, a badge, a window, a switch. */
export const SPRING = Easing.bezier(0.3, 1.35, 0.5, 1);

interface From {
  x?: number;
  y?: number;
  scale?: number;
  scaleX?: number;
}

interface EnterProps extends Pick<ViewProps, "testID" | "pointerEvents" | "accessibilityElementsHidden" | "importantForAccessibility"> {
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Where it comes from; it always ends in its own place. */
  from: From;
  ms: number;
  delay?: number;
  spring?: boolean;
  /** How long it fades in; 0 = visible all the time. */
  fade?: number;
  /** false: already there when first drawn, moves only when `replay` changes. */
  play?: boolean;
  /** A new value plays the entrance again. */
  replay?: unknown;
  /** The other way round: leaves towards `from` and fades out. */
  leave?: boolean;
}

/** One element moving into its place (or out of it). It never blocks: the content is drawn and takes touches from the start. */
export function Enter({ children, style, from, ms, delay = 0, spring = false, fade = 120, play = true, replay, leave = false, ...view }: EnterProps) {
  const reduced = useReducedMotion();
  const start = play && !reduced ? 0 : 1;
  const place = useSharedValue(start);
  const shown = useSharedValue(fade > 0 ? start : 1);
  const last = useRef<{ replay: unknown } | null>(null);
  useLayoutEffect(() => {
    const first = last.current === null;
    const changed = !first && last.current!.replay !== replay;
    last.current = { replay };
    if (reduced || !(changed || (first && play))) return;
    place.set(0);
    place.set(withDelay(delay, withTiming(1, { duration: ms, easing: spring ? SPRING : EASE_OUT })));
    if (fade > 0) {
      shown.set(0);
      shown.set(withDelay(delay, withTiming(1, { duration: fade, easing: Easing.out(Easing.quad) })));
    }
    // Only `replay` starts it again; the rest describes the run that is starting.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [replay, reduced]);
  const { x = 0, y = 0, scale = 1, scaleX = 1 } = from;
  const moving = useAnimatedStyle(() => {
    const away = leave ? place.get() : 1 - place.get();
    return {
      opacity: leave ? 1 - shown.get() : shown.get(),
      transform: [{ translateX: away * x }, { translateY: away * y }, { scale: 1 + away * (scale - 1) }, { scaleX: 1 + away * (scaleX - 1) }],
    };
  });
  return (
    <Animated.View {...view} style={[style, scaleX !== 1 && styles.fromLeft, moving]}>
      {children}
    </Animated.View>
  );
}

/** The parts of a screen one after another, the first at once. Parts past the sixth come with it. */
export function Stagger({ children, replay }: { children: ReactNode; replay?: unknown }) {
  return Children.toArray(children).map((child, i) => (
    <Enter key={typeof child === "object" && "key" in child ? child.key : i} from={{ y: i === 0 ? 10 : 22 }} ms={i === 0 ? 240 : 300} fade={200} delay={i === 0 ? 0 : 40 + Math.min(i - 1, 5) * 55} replay={replay}>
      {child}
    </Enter>
  ));
}

/** A tint of the accent over a row that was just saved; fades away. Over the children, not touchable. */
export function Glow({ color, from = 0.2 }: { color: string; from?: number }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(from);
  useLayoutEffect(() => {
    opacity.set(withTiming(0, { duration: 520, easing: Easing.out(Easing.quad) }));
  }, [opacity]);
  const fading = useAnimatedStyle(() => ({ opacity: opacity.get() }));
  if (reduced) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: color }, fading]} />;
}

/** One gleam across a badge; its parent clips it. */
export function Shine({ delay }: { delay: number }) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const x = useSharedValue(0);
  useLayoutEffect(() => {
    if (width > 0) x.set(withDelay(delay, withTiming(1, { duration: 520, easing: Easing.inOut(Easing.quad) })));
  }, [width, delay, x]);
  const moving = useAnimatedStyle(() => ({ transform: [{ translateX: -GLEAM * 2 + x.get() * (width + GLEAM * 4) }, { rotate: "18deg" }] }));
  if (reduced) return null;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      <Animated.View style={[styles.gleam, moving]} />
    </View>
  );
}

/** Two light pulses when `on` becomes true, e.g. the end of a rest. */
export function Pulse({ on, children }: { on: boolean; children: ReactNode }) {
  const scale = useSharedValue(1);
  useLayoutEffect(() => {
    if (on) scale.set(withRepeat(withSequence(withTiming(1.04, PULSE), withTiming(1, PULSE)), 2));
  }, [on, scale]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** The time left as a line that gets shorter until `endAt`. Changing the end keeps the longest time as the whole. */
export function Drain({ endAt, color, style }: { endAt: number; color: string; style?: StyleProp<ViewStyle> }) {
  const reduced = useReducedMotion();
  const total = useRef(0);
  const left = useSharedValue(1);
  useLayoutEffect(() => {
    const ms = Math.max(0, endAt - Date.now());
    total.current = Math.max(total.current, ms);
    left.set(total.current > 0 ? ms / total.current : 0);
    left.set(withTiming(0, { duration: ms, easing: Easing.linear }));
  }, [endAt, left]);
  const line = useAnimatedStyle(() => ({ transform: [{ scaleX: left.get() }] }));
  if (reduced) return null;
  return <Animated.View pointerEvents="none" style={[style, styles.fromLeft, { backgroundColor: color }, line]} />;
}

const GLEAM = 12;
const PULSE = { duration: 160, easing: Easing.inOut(Easing.quad) };

const styles = StyleSheet.create({
  fromLeft: { transformOrigin: "left" },
  gleam: { position: "absolute", top: -8, bottom: -8, width: GLEAM, backgroundColor: "rgba(255,255,255,0.55)" },
});
