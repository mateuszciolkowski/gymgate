import { useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type GestureResponderEvent, type LayoutChangeEvent, type ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { hexToHsv, hsvToHex } from "@/domain/customTheme";

type Hsv = { h: number; s: number; v: number };
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const HUE_STOPS = [0, 60, 120, 180, 240, 300, 360];

/**
 * One draggable area: the JS responder takes the touch at once and never hands it over, and `onDrag` lets the
 * sheet stop scrolling meanwhile (iOS ScrollView would steal a vertical drag). Tap and drag both report the
 * position as fractions of the area; `done` marks the release.
 */
function DragArea({
  label,
  style,
  onPick,
  onDrag,
  children,
}: {
  label: string;
  style: ViewStyle;
  onPick: (x: number, y: number, done: boolean) => void;
  onDrag: (dragging: boolean) => void;
  children: (width: number) => ReactNode;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Page position of the area's corner, taken at the touch start: locationX is relative to whatever is under the finger.
  const origin = useRef({ x: 0, y: 0 });
  const report = (e: GestureResponderEvent, done: boolean) => {
    const { pageX, pageY } = e.nativeEvent;
    onPick(clamp01((pageX - origin.current.x) / (size.width || 1)), clamp01((pageY - origin.current.y) / (size.height || 1)), done);
  };
  const end = (e: GestureResponderEvent) => {
    report(e, true);
    onDrag(false);
  };
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={style}
      onLayout={(e: LayoutChangeEvent) => setSize(e.nativeEvent.layout)}
      onStartShouldSetResponder={() => true}
      onMoveShouldSetResponder={() => true}
      onResponderTerminationRequest={() => false}
      onResponderGrant={(e) => {
        const { pageX, pageY, locationX, locationY } = e.nativeEvent;
        origin.current = { x: pageX - locationX, y: pageY - locationY };
        onDrag(true);
        report(e, false);
      }}
      onResponderMove={(e) => report(e, false)}
      onResponderRelease={end}
      onResponderTerminate={end}
    >
      {size.width > 0 ? children(size.width) : null}
    </View>
  );
}

/**
 * Free colour picker (PWA ColorPalette): a saturation/value square in the current hue and a rainbow hue strip.
 * The handles follow the finger live; the colour is stored on release. The hue is kept locally while the colour
 * is grey or black (s or v is 0), so its handle does not jump back to red.
 */
export function ColorPalette({
  accent,
  onChange,
  onDragging,
}: {
  accent: string;
  onChange: (hex: string) => void;
  onDragging: (dragging: boolean) => void;
}) {
  const stored = hexToHsv(accent);
  const [hue, setHue] = useState(stored.h);
  const [draft, setDraft] = useState<Hsv | null>(null);
  const shown: Hsv = draft ?? { ...stored, h: stored.s === 0 || stored.v === 0 ? hue : stored.h };
  const pick = (next: Hsv, done: boolean) => {
    if (!done) return setDraft(next);
    setDraft(null);
    setHue(next.h);
    onChange(hsvToHex(next.h, next.s, next.v));
  };
  const hueHex = hsvToHex(shown.h, 1, 1);
  return (
    <View style={styles.palette}>
      <DragArea
        label="Paleta kolorów"
        style={styles.square}
        onDrag={onDragging}
        onPick={(x, y, done) => pick({ h: shown.h, s: x, v: 1 - y }, done)}
      >
        {(w) => (
          <>
            <Svg width={w} height={SQUARE} pointerEvents="none">
              <Defs>
                <LinearGradient id="sv-white" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor="#FFFFFF" stopOpacity={1} />
                  <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
                </LinearGradient>
                <LinearGradient id="sv-black" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor="#000000" stopOpacity={0} />
                  <Stop offset="1" stopColor="#000000" stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect width={w} height={SQUARE} fill={hueHex} />
              <Rect width={w} height={SQUARE} fill="url(#sv-white)" />
              <Rect width={w} height={SQUARE} fill="url(#sv-black)" />
            </Svg>
            <View
              pointerEvents="none"
              style={[styles.handle, { left: shown.s * w - HANDLE / 2, top: (1 - shown.v) * SQUARE - HANDLE / 2, backgroundColor: hsvToHex(shown.h, shown.s, shown.v) }]}
            />
          </>
        )}
      </DragArea>
      <DragArea
        label="Odcień"
        style={styles.strip}
        onDrag={onDragging}
        onPick={(x, _y, done) => pick({ ...shown, h: x * 360 }, done)}
      >
        {(w) => (
          <>
            <Svg width={w} height={STRIP} pointerEvents="none">
              <Defs>
                <LinearGradient id="hue" x1="0" y1="0" x2="1" y2="0">
                  {HUE_STOPS.map((h) => (
                    <Stop key={h} offset={h / 360} stopColor={hsvToHex(h, 1, 1)} />
                  ))}
                </LinearGradient>
              </Defs>
              <Rect width={w} height={STRIP} rx={STRIP / 2} fill="url(#hue)" />
            </Svg>
            <View
              pointerEvents="none"
              style={[styles.handle, { left: (shown.h / 360) * w - HANDLE / 2, top: (STRIP - HANDLE) / 2, backgroundColor: hueHex }]}
            />
          </>
        )}
      </DragArea>
    </View>
  );
}

const SQUARE = 160;
const STRIP = 28;
const HANDLE = 28;

const styles = StyleSheet.create({
  palette: { gap: 14, paddingHorizontal: 12, paddingTop: 12 },
  square: { height: SQUARE, borderRadius: 12, overflow: "hidden" },
  // Not clipped: the handle may stick out at the ends.
  strip: { height: STRIP },
  handle: {
    position: "absolute",
    width: HANDLE,
    height: HANDLE,
    borderRadius: HANDLE / 2,
    borderWidth: 3,
    borderColor: "#FFFFFF",
    boxShadow: [{ offsetX: 0, offsetY: 1, blurRadius: 4, color: "rgba(0,0,0,0.6)" }],
  },
});
