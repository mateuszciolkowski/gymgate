import type { ReactNode } from "react";
import { ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useBarClearance } from "./navigation/BottomBar";

/** Scrollable screen body (transparent: the tab layout or stack paints the theme background): 20 px side margin, bottom space clearing for the floating bar, max width 672. */
export function ScreenContainer({
  children,
  paddingTop = 24,
}: {
  children: ReactNode;
  paddingTop?: number;
}) {
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  return (
    <ScrollView
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + paddingTop, paddingBottom: clearance },
      ]}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
});
