import type { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { displayFontFamily, fonts, toBoxShadow, useTheme } from "@/theme";
import { Icon } from "./icons";
import { Spinner } from "./Spinner";

export interface ButtonProps {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
  loadingText?: string;
  icon?: ReactNode;
  fullWidth?: boolean;
  /** The button opens and closes something below it: a chevron after the label shows which. */
  expanded?: boolean;
  /** Lines of text before it is cut; 2 for an exercise name. */
  lines?: number;
  disabled?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  children: string;
}

// Sizes from frontend/src/components/ui/Button.tsx.
const sizes = {
  sm: { paddingVertical: 9, paddingHorizontal: 16, fontSize: 13, radius: "md", minHeight: 38 },
  md: { paddingVertical: 12, paddingHorizontal: 18, fontSize: 14, radius: "md", minHeight: 44 },
  lg: { paddingVertical: 15, paddingHorizontal: 22, fontSize: 15, radius: "lg", minHeight: 52 },
} as const;

const DANGER_BG = "rgba(239,68,68,0.12)";
const DANGER_BORDER = "rgba(239,68,68,0.3)";

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  loadingText,
  icon,
  fullWidth = false,
  expanded,
  lines = 1,
  disabled = false,
  onPress,
  accessibilityLabel,
  testID,
  style,
  children,
}: ButtonProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const s = sizes[size];
  const isPrimary = variant === "primary";

  const color = { primary: c.onAccent, secondary: c.text, danger: c.error, ghost: c.textSub }[variant];
  const variantStyle: ViewStyle = {
    primary: {
      backgroundColor: loading ? c.surface3 : c.btnBg,
    },
    secondary: {
      backgroundColor: c.surface2,
      borderWidth: 1,
      borderColor: c.borderMed,
      boxShadow: [{ offsetX: 0, offsetY: 1, blurRadius: 3, color: "rgba(0, 0, 0, 0.2)" }],
    },
    danger: { backgroundColor: DANGER_BG, borderWidth: 1, borderColor: DANGER_BORDER },
    ghost: { backgroundColor: "transparent" },
  }[variant];

  // Button style tokens (crazy themes); the classic defaults change nothing.
  const b = theme.button;
  const tokenStyle: ViewStyle | null =
    variant === "ghost"
      ? null
      : {
          ...(b.shadow.length > 0 && { boxShadow: toBoxShadow(b.shadow) }),
          ...(b.borderWidth > 0 && { borderWidth: b.borderWidth, borderColor: c.text }),
        };
  const labelStyle = [
    styles.label,
    { color, fontSize: s.fontSize, lineHeight: s.fontSize * 1.5 },
    b.font === "display" && { fontFamily: displayFontFamily(theme.display, 700) },
    b.transform !== "none" && { textTransform: b.transform },
    b.tracking !== 0 && { letterSpacing: b.tracking * s.fontSize },
  ];

  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: inactive, busy: loading, expanded }}
      testID={testID}
      disabled={inactive}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: s.minHeight,
          borderRadius: b.radius ?? theme.radii[s.radius],
          paddingVertical: s.paddingVertical,
          paddingHorizontal: s.paddingHorizontal,
          alignSelf: fullWidth ? "stretch" : "auto",
          opacity: disabled ? 0.5 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        variantStyle,
        tokenStyle,
        style,
      ]}
    >
      {loading ? (
        <>
          <Spinner color={color} />
          <Text numberOfLines={lines} style={labelStyle}>{loadingText ?? children}</Text>
        </>
      ) : (
        <>
          {icon ? <View style={styles.icon}>{icon}</View> : null}
          <Text numberOfLines={lines} style={labelStyle}>{children}</Text>
          {expanded === undefined ? null : (
            <View style={expanded && styles.flipped}>
              <Icon name="chevronDown" color={color} />
            </View>
          )}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  label: { flexShrink: 1, textAlign: "center", fontFamily: fonts.dmSans[700] },
  flipped: { transform: [{ rotate: "180deg" }] },
  icon: { flexShrink: 0, flexDirection: "row", alignItems: "center" },
});
