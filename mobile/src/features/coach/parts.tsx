import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { authErrorMessage, SERVER_TEXT } from "@/features/auth/messages";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, EmptyState } from "@/ui";

/** Small pieces shared by the coach's screens (PWA coachText and card classes). */

export const shortDate = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short" });
export const message = (e: unknown) => authErrorMessage(e, SERVER_TEXT);

export function useCard() {
  const { theme } = useTheme();
  return [styles.card, cardShape(theme), { backgroundColor: theme.colors.surface, borderColor: theme.colors.border }];
}

export function CardTitle({ children }: { children: string }) {
  const { theme, display } = useTheme();
  return (
    <Text numberOfLines={2} style={[styles.title, display(700, true), { color: theme.colors.text }]}>
      {children}
    </Text>
  );
}

export function Note({ children, tone = "textMuted" }: { children: ReactNode; tone?: "textMuted" | "textSub" | "a2" | "error" }) {
  const c = useTheme().theme.colors;
  return (
    <Text accessibilityRole={tone === "error" ? "alert" : undefined} style={[styles.note, tone === "a2" && styles.bold, { color: c[tone] }]}>
      {children}
    </Text>
  );
}

/** Before the first answer: loading, or the reason there is none and another try. */
export function LoadState({ error, onRetry }: { error: string; onRetry: () => void }) {
  if (!error) return <Note>Ładowanie...</Note>;
  return (
    <View accessibilityLiveRegion="polite">
      <EmptyState title={error} />
      <Button variant="secondary" fullWidth onPress={onRetry}>
        Spróbuj ponownie
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 14, paddingHorizontal: 16, marginBottom: 12 },
  title: { flexShrink: 1, fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 22 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5, marginTop: 2 },
  bold: { fontFamily: fonts.dmSans[700] },
});
