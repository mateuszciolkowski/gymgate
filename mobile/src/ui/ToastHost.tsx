import { useEffect, useState } from "react";
import { AccessibilityInfo, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, useTheme } from "@/theme";
import { subscribeToast } from "./toast";

/** Shows the messages from showToast() above the tab bar (#208, PWA ToastHost). */
export function ToastHost() {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  useEffect(
    () =>
      subscribeToast((next) => {
        setMessage(next);
        if (next) AccessibilityInfo.announceForAccessibility(next);
      }),
    [],
  );
  if (!message) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 140 }]}>
      <View testID="toast" accessibilityLiveRegion="polite" style={[styles.toast, { backgroundColor: c.surface3, borderColor: c.borderMed }]}>
        <Text style={[styles.text, { color: c.text }]}>{message}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  toast: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  text: { fontFamily: fonts.dmSans[500], fontSize: 13, textAlign: "center" },
});
