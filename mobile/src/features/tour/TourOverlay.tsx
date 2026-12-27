import { useEffect, useRef, useState, type ComponentRef } from "react";
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Rect } from "react-native-svg";
import { bubbleTop, isTabStep, TOUR_TEXT, type TourStepId } from "@/domain/tour";
import { cardShape, fonts, pwaBarlow, tabularNums, toBoxShadow, useTheme, type Theme } from "@/theme";
import { Button, CardBand, revealTourTarget, tourNode, useBarClearance } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";

/** Room between the button and the ring around it. */
const RING_GAP = 6;
const EDGE = 12;
const BUBBLE_WIDTH = 300;
/** Its height before the first layout. */
const BUBBLE_HEIGHT = 144;
/** The button moves with scrolling or a banner; there is no event for that, so its place is read again. Only while a step is on. */
const FOLLOW_MS = 150;

interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Corners of the marked button; the ring runs around them. */
const cornerOf = (step: TourStepId, theme: Theme): number => {
  if (step === "plan" || step === "start") return theme.radii.lg;
  if (step === "finish") return 999;
  return isTabStep(step) ? 8 : 12;
};

interface Props {
  step: TourStepId;
  /** "2 z 4". */
  count: string | null;
  /** Nothing follows: "Gotowe", nothing to skip. */
  last: boolean;
  onNext: () => void;
  onSkip: () => void;
}

const roundedRect = (b: Box, r: number) =>
  `M${b.x + r} ${b.y}h${b.width - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${b.height - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${2 * r - b.width}a${r} ${r} 0 0 1 ${-r} ${-r}v${2 * r - b.height}a${r} ${r} 0 0 1 ${r} ${-r}z`;

/**
 * One step of the guide (ADR 100, PWA Tour): the screen dims, the marked button stays lit in a ring, a bubble says what
 * it is for. The lit button works as always. While the guide walks through the tabs only the lit one can be pressed;
 * later the rest of the screen works too. Without its button on the screen nothing is shown.
 */
export function TourOverlay({ step, count, last, onNext, onSkip }: Props) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [target, setTarget] = useState<Box | null>(null);
  const [bubble, setBubble] = useState(BUBBLE_HEIGHT);
  // Where the overlay itself starts in the window: not at 0 on every Android.
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const root = useRef<ComponentRef<typeof View>>(null);
  const onTabs = isTabStep(step);
  const { title, text } = TOUR_TEXT[step];
  const shown = target !== null;
  const clearance = useBarClearance();

  useEffect(() => {
    let on = true;
    let revealed = false;
    const read = () => {
      const node = tourNode(step);
      if (!node) return setTarget(null);
      node.measureInWindow((x, y, w, h) => {
        if (!on) return;
        if (!onTabs && h > 0 && !revealed && y + h > height - clearance) {
          revealed = true;
          revealTourTarget(step);
        }
        const visible = w > 0 && h > 0 && y >= 0 && y + h <= height;
        setTarget((old) => {
          if (!visible) return null;
          return old && old.x === x && old.y === y && old.width === w && old.height === h ? old : { x, y, width: w, height: h };
        });
      });
    };
    read();
    const id = setInterval(read, FOLLOW_MS);
    return () => {
      on = false;
      clearInterval(id);
    };
  }, [step, height, onTabs, clearance]);

  useEffect(() => {
    if (shown) AccessibilityInfo.announceForAccessibility(`${title}. ${text}`);
  }, [shown, title, text]);

  const box = target && { x: target.x - origin.x - RING_GAP, y: target.y - origin.y - RING_GAP, width: target.width + 2 * RING_GAP, height: target.height + 2 * RING_GAP };
  const radius = box ? Math.min(cornerOf(step, theme) + RING_GAP, box.height / 2, box.width / 2) : 0;
  const bubbleWidth = Math.min(BUBBLE_WIDTH, width - 2 * EDGE);
  return (
    <View
      ref={root}
      collapsable={false}
      pointerEvents="box-none"
      onLayout={() => root.current?.measureInWindow((x, y) => setOrigin((o) => (o.x === x && o.y === y ? o : { x, y })))}
      style={[StyleSheet.absoluteFill, styles.root]}
    >
      {box ? (
        <>
          {/* Around the lit button, so it gets the tap itself. */}
          {onTabs
            ? [
                { left: 0, right: 0, top: 0, height: box.y },
                { left: 0, right: 0, top: box.y + box.height, bottom: 0 },
                { left: 0, width: box.x, top: box.y, height: box.height },
                { left: box.x + box.width, right: 0, top: box.y, height: box.height },
              ].map((side, i) => <View key={i} testID="tour-cover" style={[styles.cover, side]} onStartShouldSetResponder={() => true} />)
            : null}
          {/* Svg takes taps on iOS even with pointerEvents="none"; a View around it does let them through. */}
          <View testID="tour-dim" pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Path d={`M0 0h${width}v${height}h${-width}z${roundedRect(box, radius)}`} fillRule="evenodd" fill="#000" fillOpacity={0.6} />
              <Rect x={box.x} y={box.y} width={box.width} height={box.height} rx={radius} fill="none" stroke={c.a1} strokeWidth={2} />
            </Svg>
          </View>
          <View
            testID={`tour-${step}`}
            accessibilityViewIsModal={onTabs}
            onLayout={(e) => setBubble(e.nativeEvent.layout.height)}
            style={[
              styles.bubble,
              cardShape(theme),
              {
                top: bubbleTop({ top: box.y, height: box.height }, bubble, { top: insets.top + EDGE, bottom: height - insets.bottom - EDGE }),
                left: Math.max(EDGE, Math.min(box.x + box.width / 2 - bubbleWidth / 2, width - EDGE - bubbleWidth)),
                width: bubbleWidth,
                backgroundColor: c.surface,
                borderColor: c.borderStrong,
                boxShadow: toBoxShadow(theme.shadowElevated),
              },
            ]}
          >
            <CardBand />
            <View style={styles.head}>
              <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
                {title}
              </Text>
              {count ? <Text style={[styles.count, tabularNums, { color: c.textMuted }]}>{count}</Text> : null}
            </View>
            <Text style={[styles.text, { color: c.textSub }]}>{text}</Text>
            <View style={styles.actions}>
              {last ? (
                <View />
              ) : (
                <Button variant="ghost" testID="tour-skip" style={styles.skip} onPress={onSkip}>
                  Pomiń samouczek
                </Button>
              )}
              {/* In a step to do the lit button is the main one. */}
              <Button variant={onTabs ? "primary" : "secondary"} testID="tour-next" onPress={onNext}>
                {last ? "Gotowe" : "Dalej"}
              </Button>
            </View>
          </View>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // Over the bottom bar (30), under the drawer (40).
  root: { zIndex: 36 },
  cover: { position: "absolute" },
  bubble: { position: "absolute", padding: 16, borderWidth: 1 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  title: { flexShrink: 1, fontFamily: pwaBarlow[800], fontSize: 18, lineHeight: 24 },
  count: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20, marginTop: 2 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 12 },
  skip: { marginLeft: -12 },
});
