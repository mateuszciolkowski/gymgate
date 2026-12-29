import { useLayoutEffect, type ReactNode } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";
import { EASE_OUT, SPRING } from "@/ui/motion";

/** Height of one slot: the row (62), its alternatives line (34, #295) and the gap (8). Rows must be exactly this tall for the drag maths. */
export const ROW_HEIGHT = 104;

/** A held row grows by this much. */
const LIFT = 0.04;

interface Drag {
  /** Index of the row being dragged, -1 when idle. */
  from: SharedValue<number>;
  /** Slot the dragged row would land in. */
  over: SharedValue<number>;
  dy: SharedValue<number>;
  /** Per row: index of the first row of its block (a superset pair is one block of two rows, ADR 051). */
  blockStart: number[];
  /** Per row: how many rows its block has. */
  blockSize: number[];
  /** Height of one slot. */
  rowHeight: number;
}

interface RowProps {
  index: number;
  count: number;
  drag: Drag;
  onMove: (from: number, to: number) => void;
  /** `handle` wraps the drag grip passed to the content. */
  children: (handle: (grip: ReactNode) => ReactNode) => ReactNode;
}

/** Writes a shared value; kept out of the components because the React compiler lint rejects `.value =` on props. */
function put<T>(sv: SharedValue<T>, value: T) {
  "worklet";
  sv.value = value;
}

/** Slots the block that starts at row `from` moves when dropped on row `to` (blocks move as units; 0 inside its own block). */
function dragOffset(drag: Drag, from: number, to: number): number {
  "worklet";
  const { blockStart, blockSize } = drag;
  const fs = blockStart[from]!;
  const ts = blockStart[to]!;
  if (fs === ts) return 0;
  const fn = blockSize[from]!;
  return ts > fs ? ts + blockSize[to]! - fs - fn : ts - fs;
}

/** Slots a row that is not in the dragged block moves while the dragged one hovers over `over`. */
function shiftOf(drag: Drag, index: number, from: number, over: number): number {
  "worklet";
  const { blockStart, blockSize } = drag;
  const fs = blockStart[from]!;
  const ts = blockStart[over]!;
  const is = blockStart[index]!;
  const fn = blockSize[from]!;
  if (ts > fs && is > fs && is <= ts) return -fn;
  if (ts < fs && is >= ts && is < fs) return fn;
  return 0;
}

function Row({ index, count, drag, onMove, children }: RowProps) {
  const { from, over, dy } = drag;
  // How far this row is lifted, 0 to 1: it rises when held and settles softly when put down (#613).
  const lift = useSharedValue(0);
  const pan = usePanGesture({
    // The handle claims a vertical drag at once, so the page scroll does not fight it.
    minDistance: 4,
    onActivate: () => {
      "worklet";
      put(from, index);
      put(over, index);
      put(dy, 0);
      put(lift, withTiming(1, { duration: 160, easing: EASE_OUT }));
    },
    onUpdate: (e) => {
      "worklet";
      put(dy, e.translationY);
      put(over, Math.min(count - 1, Math.max(0, Math.round(index + e.translationY / drag.rowHeight))));
    },
    onFinalize: () => {
      "worklet";
      put(lift, withTiming(0, { duration: 320, easing: SPRING }));
      if (from.value !== index) return;
      const to = over.value;
      // The drag state is cleared by the list once React shows the new order (no flash of the old one).
      put(dy, withTiming(dragOffset(drag, index, to) * drag.rowHeight, { duration: 120 }, () => {
        "worklet";
        scheduleOnRN(onMove, index, to);
      }));
    },
  });

  const style = useAnimatedStyle(() => {
    const f = from.value;
    const alone = drag.blockSize[index] === 1;
    // Every row of the dragged block follows the finger (a pair moves as one).
    if (f >= 0 && drag.blockStart[f] === drag.blockStart[index]) return { transform: [{ translateY: dy.value }, { scale: alone ? 1 + lift.value * LIFT : 1.02 }], zIndex: 10, opacity: 0.95 };
    return { transform: [{ translateY: f < 0 ? 0 : withTiming(shiftOf(drag, index, f, over.value) * drag.rowHeight, { duration: 120 }) }, { scale: 1 + (alone ? lift.value * LIFT : 0) }], zIndex: lift.value > 0 ? 1 : 0, opacity: 1 };
  });

  return (
    <Animated.View style={[{ height: drag.rowHeight }, style]}>
      {children((grip) => (
        <GestureDetector gesture={pan}>{grip}</GestureDetector>
      ))}
    </Animated.View>
  );
}

/** Vertical list whose rows are reordered by dragging their grip (replaces the PWA dnd-kit list). Fixed-height rows. */
export function ReorderList<T>({
  items,
  keyOf,
  onMove,
  renderRow,
  blockStart,
  rowHeight = ROW_HEIGHT,
}: {
  items: T[];
  /** Height of every row (default: the plan form's exercise row). */
  rowHeight?: number;
  /** Per row: index of the first row of its block; omitted = every row is its own block. */
  blockStart?: number[];
  keyOf: (item: T) => string;
  onMove: (from: number, to: number) => void;
  renderRow: (item: T, index: number, handle: (grip: ReactNode) => ReactNode) => ReactNode;
}) {
  const from = useSharedValue(-1);
  const over = useSharedValue(-1);
  const dy = useSharedValue(0);
  const starts = blockStart ?? items.map((_, i) => i);
  const sizes = starts.map((st) => starts.filter((x) => x === st).length);
  const drag: Drag = { from, over, dy, blockStart: starts, blockSize: sizes, rowHeight };
  const reset = () => {
    from.value = -1;
    dy.value = 0;
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs when the new order is on screen
  useLayoutEffect(reset, [items]);
  const move = (a: number, b: number) => {
    onMove(a, b);
    if (a === b) reset();
  };
  return (
    <View style={{ height: items.length * rowHeight }}>
      {items.map((item, i) => (
        <Row key={keyOf(item)} index={i} count={items.length} drag={drag} onMove={move}>
          {(handle) => renderRow(item, i, handle)}
        </Row>
      ))}
    </View>
  );
}
