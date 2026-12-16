import { createContext, useContext, useEffect, useMemo, useState, type ComponentRef, type ReactNode, type RefObject } from "react";
import { Keyboard, Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { pwaBarlow, radius, tabularNums, useTheme } from "@/theme";
import { Icon } from "@/ui";

/** Height of the pad without the safe area (PWA SetEditor). */
export const NUM_PAD_HEIGHT = 224;

/** The set field the pad types into. */
export interface PadTarget {
  /** The weight takes a decimal comma, reps do not. */
  decimal: boolean;
  /** A digit, a comma, or an empty string for backspace. */
  onKey: (key: string) => void;
  /** Kept visible above the pad. */
  editor: RefObject<ComponentRef<typeof View> | null>;
}

interface NumPadState {
  target: PadTarget | null;
  show: (target: PadTarget | null) => void;
}

const NumPadContext = createContext<NumPadState>({ target: null, show: () => {} });

export const useNumPad = () => useContext(NumPadContext);

/**
 * Digits at the bottom of the screen in place of the system keyboard (#262, PWA NumPad). Drawn above the whole app, so
 * the bottom bar never covers them; `screen` is the current path; leaving it blurs the field, which closes the pad.
 */
export function NumPadProvider({ screen, children }: { screen: string; children: ReactNode }) {
  const [target, show] = useState<PadTarget | null>(null);
  const value = useMemo(() => ({ target, show }), [target]);
  // The screen below stays mounted in the stack, so the field has to let go of the focus itself.
  useEffect(() => () => Keyboard.dismiss(), [screen]);
  return (
    <NumPadContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        {target ? <NumPad target={target} /> : null}
      </View>
    </NumPadContext.Provider>
  );
}

function NumPad({ target }: { target: PadTarget }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const key = (label: string, value: string) => (
    <Pressable
      key={label}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID={`num-pad-${value === "" ? "backspace" : value === "," ? "comma" : value}`}
      onPress={() => target.onKey(value)}
      style={({ pressed }) => [styles.key, { backgroundColor: c.surface3, opacity: pressed ? 0.6 : 1 }]}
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
    <View
      testID="num-pad"
      accessibilityLabel="Klawiatura numeryczna"
      // A tap between the keys stays here and does not reach the screen below.
      onStartShouldSetResponder={() => true}
      style={[
        styles.pad,
        { height: NUM_PAD_HEIGHT + insets.bottom, paddingBottom: 12 + insets.bottom, backgroundColor: c.surface, borderTopColor: c.borderMed },
      ]}
    >
      <View style={styles.row}>{["1", "2", "3"].map(digit)}</View>
      <View style={styles.row}>{["4", "5", "6"].map(digit)}</View>
      <View style={styles.row}>{["7", "8", "9"].map(digit)}</View>
      <View style={styles.row}>
        {target.decimal ? key("Przecinek", ",") : <View style={styles.empty} />}
        {digit("0")}
        {key("Usuń cyfrę", "")}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  pad: { position: "absolute", left: 0, right: 0, bottom: 0, zIndex: 50, borderTopWidth: 1, paddingHorizontal: 12, paddingTop: 12, gap: 8 },
  row: { flex: 1, flexDirection: "row", gap: 8, width: "100%", maxWidth: 576, alignSelf: "center" },
  key: { flex: 1, borderRadius: radius.md, alignItems: "center", justifyContent: "center" },
  empty: { flex: 1 },
  text: { fontFamily: pwaBarlow[700], fontSize: 17 },
});
