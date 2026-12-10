import { useState, type ReactNode } from "react";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  SWIPE_INTENT_SLOP,
  swipeIntent,
  swipeShouldDelete,
} from "@/domain/swipeDelete";

const SLIDE_OUT_MS = 150;

/**
 * Swipe right past 40% of the width to delete (PWA SwipeToDelete). A touch near the left edge belongs to the
 * drawer, and a mostly vertical move to the scroll view: the pan fails on vertical movement and ignores the edge.
 */
export function SwipeToDelete({ children, onDelete }: { children: ReactNode; onDelete: () => void }) {
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const [leaving, setLeaving] = useState(false);

  const slideOut = () => {
    setLeaving(true);
    setTimeout(onDelete, SLIDE_OUT_MS);
  };

  const pan = usePanGesture({
    activeOffsetX: SWIPE_INTENT_SLOP,
    failOffsetY: [-SWIPE_INTENT_SLOP, SWIPE_INTENT_SLOP],
    enabled: !leaving,
    onUpdate: (e) => {
      "worklet";
      const horizontal = swipeIntent(e.absoluteX - e.translationX, e.translationX, e.translationY) === "horizontal";
      x.set(horizontal ? Math.max(0, e.translationX) : 0);
    },
    onDeactivate: (e) => {
      "worklet";
      if (swipeShouldDelete(x.get(), width.get())) {
        x.set(withTiming(width.get(), { duration: SLIDE_OUT_MS }));
        scheduleOnRN(slideOut);
      } else {
        x.set(withTiming(0, { duration: SLIDE_OUT_MS }));
      }
    },
  });

  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }], opacity: leaving ? 0.5 : 1 }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View testID="swipe-row" style={style} onLayout={(e) => width.set(e.nativeEvent.layout.width)}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
}
