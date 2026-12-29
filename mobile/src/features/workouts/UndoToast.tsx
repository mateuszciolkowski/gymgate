import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import { fonts, useTheme } from "@/theme";
import { Enter } from "@/ui/motion";

/** Bottom toast with a "Cofnij" button, full width (#261, PWA UndoToast). `bottom` is the clearance above the tab bar. */
export function UndoToast({ message, onUndo, bottom }: { message: string; onUndo: () => void; bottom: number }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Enter from={{ y: 70 }} ms={340} spring pointerEvents="box-none" style={[styles.wrap, { bottom }]}>
      <View
        accessibilityRole="alert"
        testID="undo-toast"
        style={[styles.toast, { backgroundColor: c.surface3, borderColor: c.borderMed }]}
      >
        <Text style={[styles.message, { color: c.text }]}>{message}</Text>
        <Pressable accessibilityRole="button" hitSlop={10} testID="undo-toast-undo" onPress={onUndo}>
          <Text style={[styles.undo, { color: c.a2 }]}>Cofnij</Text>
        </Pressable>
      </View>
    </Enter>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16 },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 16,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  message: { flex: 1, fontFamily: fonts.dmSans[500], fontSize: 13 },
  undo: { fontFamily: fonts.dmSans[700], fontSize: 13 },
});
