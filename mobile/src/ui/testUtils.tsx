import { render } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ThemeProvider, type ThemeName } from "@/theme";
const metrics = { frame: { x: 0, y: 0, width: 390, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };

/** Renders with the providers every themed component needs, in the default theme or the given one. */
export function renderThemed(ui: ReactElement, theme?: ThemeName) {
  const storage = { getItemSync: () => theme ?? null, setItemSync: () => undefined };
  return render(
    <SafeAreaProvider initialMetrics={metrics}>
      <ThemeProvider storage={storage}>{ui}</ThemeProvider>
    </SafeAreaProvider>,
  );
}
