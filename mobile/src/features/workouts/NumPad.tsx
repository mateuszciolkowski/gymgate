import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pwaBarlow, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";

type EditorRef = RefObject<ComponentRef<typeof View> | null>;

/** The panel of one open set editor. */
interface SetPanel {
  node: ReactNode;
  /** The edited row, kept visible above the panel. */
  editor: EditorRef;
  /** Android back. */
  onCancel: () => void;
}

interface OpenPanel extends SetPanel {
  id: string;
  /** Path the editor was opened on: the screen below stays mounted in the stack, its panel must not show on another. */
  screen: string;
}

/** Stable, so pushing a new panel does not render the editor again; null without a provider (the panel is drawn in place). */
const PanelHostContext = createContext<((id: string, panel: SetPanel | null) => void) | null>(null);
const ShownPanelContext = createContext<{ editor: EditorRef | null; height: number }>({ editor: null, height: 0 });

export const usePanelHost = () => useContext(PanelHostContext);
/** The edited row and the height of the panel over it; no editor when none is open on this screen. */
export const useShownPanel = () => useContext(ShownPanelContext);

/**
 * Draws the panel of the open set editor at the bottom, above the whole app, so the bottom bar never covers it
 * (ADR 094, #262). `screen` is the current path; with two editors open the last one is on top.
 */
export function NumPadProvider({ screen, children }: { screen: string; children: ReactNode }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const [panels, setPanels] = useState<OpenPanel[]>([]);
  const [height, setHeight] = useState(0);
  const path = useRef(screen);
  useLayoutEffect(() => {
    path.current = screen;
  }, [screen]);
  const host = useCallback((id: string, panel: SetPanel | null) => {
    setPanels((open) => {
      if (!panel) return open.filter((p) => p.id !== id);
      const at = open.findIndex((p) => p.id === id);
      return at < 0 ? [...open, { ...panel, id, screen: path.current }] : open.map((p, i) => (i === at ? { ...p, ...panel } : p));
    });
  }, []);
  const shown = panels.filter((p) => p.screen === screen).at(-1);
  const editor = shown?.editor ?? null;
  const value = useMemo(() => ({ editor, height: editor ? height : 0 }), [editor, height]);

  const onCancel = shown?.onCancel;
  useEffect(() => {
    if (!onCancel) return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      onCancel();
      return true;
    });
    return () => back.remove();
  }, [onCancel]);
  // The screen below stays mounted in the stack, so the field has to let go of the focus itself.
  useEffect(() => () => Keyboard.dismiss(), [screen]);

  return (
    <PanelHostContext.Provider value={host}>
      <ShownPanelContext.Provider value={value}>
        <View style={styles.root}>
          {children}
          {shown ? (
            <View
              key={shown.id}
              testID="set-panel"
              // A tap between the buttons stays here and does not reach the screen below.
              onStartShouldSetResponder={() => true}
              onLayout={(e) => setHeight(e.nativeEvent.layout.height)}
              style={[styles.panel, { maxHeight: windowHeight - insets.top, backgroundColor: c.surface, borderColor: c.borderMed }]}
            >
              <ScrollView
                bounces={false}
                keyboardShouldPersistTaps="always"
                showsVerticalScrollIndicator={false}
                style={styles.scroll}
                contentContainerStyle={[styles.content, { paddingBottom: 12 + insets.bottom }]}
              >
                {shown.node}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </ShownPanelContext.Provider>
    </PanelHostContext.Provider>
  );
}

/** Windows this low get smaller keys and fields, so the edited row still shows above the panel. */
export const useLowWindow = () => useWindowDimensions().height <= 700;

interface NumPadProps {
  /** The weight takes a decimal comma, reps do not. */
  decimal: boolean;
  /** A digit, a comma, or an empty string for backspace. */
  onKey: (key: string) => void;
}

/** Digits of the set panel in place of the system keyboard (#262, PWA NumPad). */
export function NumPad({ decimal, onKey }: NumPadProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const low = useLowWindow();
  const key = (label: string, value: string) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={`num-pad-${value === "" ? "backspace" : value === "," ? "comma" : value}`}
      onPress={() => onKey(value)}
      style={({ pressed }) => [styles.key, low && styles.keyLow, { backgroundColor: c.surface2, opacity: pressed ? 0.6 : 1 }]}
    >
      {value === "" ? (
        <Icon name="backspace" color={c.text} />
      ) : (
        <Text allowFontScaling={false} style={[styles.text, display(700), tabularNums, { color: c.text }]}>{value}</Text>
      )}
    </Pressable>
  );
  const digit = (d: string) => key(d, d);
  return (
    <View testID="num-pad" accessibilityLabel="Klawiatura numeryczna" style={styles.pad}>
      <View style={styles.row}>{["1", "2", "3"].map(digit)}</View>
      <View style={styles.row}>{["4", "5", "6"].map(digit)}</View>
      <View style={styles.row}>{["7", "8", "9"].map(digit)}</View>
      <View style={styles.row}>
        {decimal ? key("Przecinek", ",") : <View style={styles.empty} />}
        {digit("0")}
        {key("Usuń cyfrę", "")}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  panel: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 50, borderWidth: 1, borderBottomWidth: 0, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: "hidden" },
  scroll: { flexGrow: 0 },
  content: { width: "100%", maxWidth: 576, alignSelf: "center", paddingHorizontal: 16, paddingTop: 8 },
  pad: { gap: 7 },
  row: { flexDirection: "row", gap: 7 },
  key: { flex: 1, height: 52, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  keyLow: { height: 44 },
  empty: { flex: 1 },
  text: { fontFamily: pwaBarlow[700], fontSize: 22 },
});
