import { Text, type TextProps } from "react-native";
import { MAX_FONT_SCALE } from "@/theme/typography";

/**
 * `Text` with system font scaling capped at MAX_FONT_SCALE (#200). React 19 dropped `defaultProps` on function
 * components, so the workout path imports this instead of `Text` (`import { ScaledText as Text }`).
 */
export function ScaledText(props: TextProps) {
  return <Text maxFontSizeMultiplier={MAX_FONT_SCALE} {...props} />;
}
