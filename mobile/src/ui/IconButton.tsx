import type { ReactNode } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import { radius, useTheme } from "@/theme";
import { slopFor } from "./touch";

export interface IconButtonProps {
  /** Accessible name (required: the button has no text). */
  label: string;
  variant?: "primary" | "secondary" | "danger" | "ghost";
  /** Visual size; the hit area is lifted to 44x44 with hitSlop (#168). */
  size?: number;
  disabled?: boolean;
  onPress?: () => void;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}

/** Icon-only button: keeps its visual size, the touch box is 44x44. Counterpart of the PWA IconButton. */
export function IconButton({ label, variant = "secondary", size = 36, disabled = false, onPress, testID, style, children }: IconButtonProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const variantStyle: ViewStyle = {
    primary: { backgroundColor: c.btnBg, borderWidth: 1, borderColor: "rgba(255, 255, 255, 0.15)" },
    secondary: { backgroundColor: c.surface2, borderWidth: 1, borderColor: c.borderMed },
    danger: { backgroundColor: "rgba(239,68,68,0.12)", borderWidth: 1, borderColor: "rgba(239,68,68,0.3)" },
    ghost: { backgroundColor: "transparent" },
  }[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      hitSlop={slopFor(size)}
      style={({ pressed }) => [
        {
          width: size,
          height: size,
          borderRadius: radius.md,
          alignItems: "center",
          justifyContent: "center",
          opacity: disabled ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        variantStyle,
        style,
      ]}
    >
      {children}
    </Pressable>
  );
}
