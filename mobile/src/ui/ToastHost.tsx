import { useEffect, useState } from "react";
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, useTheme } from "@/theme";
import { hideToast, subscribeToast, type Toast } from "./toast";

/** Shows the messages from showToast() above the tab bar (#208, PWA ToastHost); an action is a button like "Cofnij" in UndoToast. */
export function ToastHost() {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<Toast | null>(null);
  useEffect(
    () =>
      subscribeToast((next) => {
        setToast(next);
        if (next) AccessibilityInfo.announceForAccessibility(next.action ? `${next.message}. ${next.action.label}` : next.message);
      }),
    [],
  );
  if (!toast) return null;
  const { action } = toast;
  return (
    <View pointerEvents={action ? "box-none" : "none"} style={[styles.wrap, { bottom: insets.bottom + 140 }]}>
      <View
        testID="toast"
        accessibilityLiveRegion="polite"
        style={[styles.toast, action && styles.row, { backgroundColor: c.surface3, borderColor: c.borderMed }]}
      >
        <Text style={[styles.text, action && styles.message, { color: c.text }]}>{toast.message}</Text>
        {action ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={{ left: 10, right: 10 }}
            testID="toast-action"
            style={styles.button}
            onPress={() => {
              hideToast();
              action.onPress();
            }}
          >
            <Text style={[styles.action, { color: c.a2 }]}>{action.label}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  toast: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12 },
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  text: { fontFamily: fonts.dmSans[500], fontSize: 13, textAlign: "center" },
  message: { flexShrink: 1, textAlign: "left" },
  // 44 pt tall without growing the toast (#205).
  button: { minHeight: 44, justifyContent: "center", marginVertical: -12 },
  action: { fontFamily: fonts.dmSans[700], fontSize: 13 },
});
