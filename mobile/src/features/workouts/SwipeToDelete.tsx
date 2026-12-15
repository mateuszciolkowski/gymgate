import { useCallback, useEffect, useState, type ReactNode } from "react";
import { Pressable, StyleSheet } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import {
  SWIPE_ACTION_WIDTH,
  SWIPE_COLLAPSE_MS,
  SWIPE_GAP,
  SWIPE_DELETE_FRACTION,
  SWIPE_OUT_MS,
  SWIPE_INTENT_SLOP,
  swipeIntent,
  swipeRelease,
} from "@/domain/swipeDelete";
import { useTheme } from "@/theme";
import { Icon } from "@/ui/icons";
import { tapHaptic } from "@/ui/haptics";

const SPRING = { damping: 24, stiffness: 260, mass: 0.7 };
/** Soft tint behind the red trash icon, not a full red block (owner feedback); the same in every theme. */
const SOFT_ERROR = "rgba(239,68,68,0.18)";

// One row open at a time, as in iOS lists: opening another closes this one.
let closeOpenRow: (() => void) | null = null;

/**
 * Swipe right to uncover a red delete button that stays open; tapping it, or swiping past 60% of the width, deletes
 * (ADR 015). A touch near the left edge belongs to the drawer, and a mostly vertical move to the scroll view.
 */
export function SwipeToDelete({
  children,
  onDelete,
  disabled = false,
}: {
  children: ReactNode;
  onDelete: () => void;
  /** No swipe (an expanded exercise card, whose sets swipe instead). */
  disabled?: boolean;
}) {
  const { theme } = useTheme();
  const x = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  const collapse = useSharedValue(1);
  const base = useSharedValue(-1); // offset when the drag started; -1 between drags
  const shift = useSharedValue(0); // the activation offset, taken off the drag
  const armed = useSharedValue(false); // past the full-swipe point, for one haptic tick
  const [open, setOpen] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const close = useCallback(() => {
    x.set(withSpring(0, SPRING));
    setOpen(false);
  }, [x]);

  useEffect(() => {
    if (!open) return;
    closeOpenRow?.();
    closeOpenRow = close;
    return () => {
      if (closeOpenRow === close) closeOpenRow = null;
    };
  }, [open, close]);

  const remove = () => {
    setOpen(false);
    setLeaving(true);
    x.set(withTiming(width.get(), { duration: SWIPE_OUT_MS }));
    setTimeout(() => collapse.set(withTiming(0, { duration: SWIPE_COLLAPSE_MS })), SWIPE_OUT_MS);
    setTimeout(onDelete, SWIPE_OUT_MS + SWIPE_COLLAPSE_MS);
  };

  const pan = usePanGesture({
    // Closed rows take only a rightward drag; an open one also a leftward drag, to close it.
    activeOffsetX: open ? [-SWIPE_INTENT_SLOP, SWIPE_INTENT_SLOP] : SWIPE_INTENT_SLOP,
    failOffsetY: [-SWIPE_INTENT_SLOP, SWIPE_INTENT_SLOP],
    enabled: !leaving && !disabled,
    onUpdate: (e) => {
      "worklet";
      if (base.get() < 0) {
        base.set(x.get());
        // Start from where the finger is now, so the row does not jump by the activation offset.
        shift.set(Math.sign(e.translationX) * SWIPE_INTENT_SLOP);
      }
      const from = base.get();
      const dx = e.translationX - shift.get();
      const horizontal = swipeIntent(e.absoluteX - e.translationX, e.translationX, e.translationY, from > 0) === "horizontal";
      const next = horizontal ? Math.min(width.get(), Math.max(0, from + dx)) : from;
      x.set(next);
      const pastFull = next >= width.get() * SWIPE_DELETE_FRACTION;
      if (pastFull !== armed.get()) {
        armed.set(pastFull);
        if (pastFull) scheduleOnRN(tapHaptic);
      }
    },
    onDeactivate: () => {
      "worklet";
      base.set(-1);
      armed.set(false);
      const release = swipeRelease(x.get(), width.get());
      if (release === "delete") {
        scheduleOnRN(remove);
        return;
      }
      x.set(withSpring(release === "open" ? SWIPE_ACTION_WIDTH : 0, SPRING));
      scheduleOnRN(setOpen, release === "open");
    },
  });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const actionStyle = useAnimatedStyle(() => ({ width: Math.max(0, x.get() - SWIPE_GAP), opacity: x.get() > 0 ? 1 : 0 }));
  const outerStyle = useAnimatedStyle(() =>
    collapse.get() < 1 ? { height: height.get() * collapse.get(), opacity: collapse.get(), overflow: "hidden" } : {},
  );

  return (
    <Animated.View style={outerStyle}>
      <Animated.View style={[styles.action, { backgroundColor: SOFT_ERROR }, actionStyle]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Usuń"
          testID="swipe-delete"
          disabled={!open}
          onPress={remove}
          style={styles.actionButton}
        >
          <Icon name="trash" size={18} color={theme.colors.error} />
        </Pressable>
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View
          testID="swipe-row"
          style={rowStyle}
          onLayout={(e) => {
            width.set(e.nativeEvent.layout.width);
            if (!leaving) height.set(e.nativeEvent.layout.height);
          }}
        >
          {children}
          {open ? (
            // While open, a tap on the row closes it instead of reaching the controls underneath.
            <Pressable testID="swipe-close" style={StyleSheet.absoluteFill} onPress={close} />
          ) : null}
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  action: { position: "absolute", left: 0, top: 0, bottom: 0, borderRadius: 12, overflow: "hidden" },
  actionButton: { flex: 1, alignItems: "flex-end", justifyContent: "center", paddingRight: (SWIPE_ACTION_WIDTH - 18) / 2 },
});
