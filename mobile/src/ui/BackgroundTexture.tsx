import { StyleSheet } from "react-native";
import Svg, { Circle, Defs, Pattern, Rect } from "react-native-svg";
import { useTheme } from "@/theme";

/** The theme's dot texture (PWA body `radial-gradient(<dot> 1px, …) 0 0 / 7px 7px`) behind a screen; nothing when none. */
export function BackgroundTexture() {
  const { theme } = useTheme();
  if (!theme.textureDot) return null;
  return (
    <Svg testID="background-texture" pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <Pattern id="gg-dots" width={7} height={7} patternUnits="userSpaceOnUse">
          <Circle cx={3.5} cy={3.5} r={1} fill={theme.textureDot} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#gg-dots)" />
    </Svg>
  );
}
