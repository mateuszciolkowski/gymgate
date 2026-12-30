import { useLayoutEffect, useRef, type ReactNode } from "react";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useStill } from "@/ui/still";

/** A short entrance when another exercise comes on the screen, so the jump to the next one is seen (ADR 109). */
export function ExercisePage({ screen, children }: { screen: string | null; children: ReactNode }) {
  const shown = useSharedValue(1);
  const reduced = useStill();
  const last = useRef(screen);
  useLayoutEffect(() => {
    const changed = last.current !== null && screen !== null && last.current !== screen;
    last.current = screen;
    if (!changed || reduced) return;
    shown.set(0);
    shown.set(withTiming(1, { duration: 200, easing: Easing.bezier(0.16, 1, 0.3, 1) }));
  }, [screen, reduced, shown]);
  const style = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ translateY: (1 - shown.get()) * 8 }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}
