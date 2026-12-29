import type { ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal as RNModal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "react-native-reanimated";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { confirmDiscard } from "./alerts";
import { Icon } from "./icons";
import { Enter } from "./motion";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: "sm" | "md" | "lg" | "xl";
  showCloseButton?: boolean;
  /** A form that can be taller than the screen (small phone, keyboard): its content scrolls under the title (#466). Not with a list inside. */
  scroll?: boolean;
  /** Unsaved input: a backdrop tap or Android back asks before closing (#291). The close button and the dialog's own buttons do not. */
  dirty?: boolean;
  /** The form's own save, which closes the dialog when it succeeds: adds "Zapisz i wyjdź" to that question. */
  onSave?: () => void;
  /** Runs once the window is gone (after its fade-out), e.g. to open the next window: iOS cannot show one while another fades. */
  onDismiss?: () => void;
  /** The window shows its second step: an arrow before the title and Android back return to the first one. */
  onBack?: () => void;
}

const MAX_WIDTH = { sm: 384, md: 448, lg: 512, xl: 576 } as const;

/** Centered window on a dimmed backdrop (PWA `Modal`). Android back and backdrop tap close it (after a question when `dirty`). */
export function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "md",
  showCloseButton = true,
  dirty = false,
  onSave,
  onDismiss,
  onBack,
  scroll = false,
}: ModalProps) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  // Screens under StatusFrame get a zero top inset, but this window covers the whole screen.
  const top = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
  const dismiss = () => (dirty ? void confirmDiscard(!!onSave).then((answer) => (answer === "save" ? onSave?.() : answer && onClose())) : onClose());
  return (
    <RNModal
      visible={isOpen}
      transparent
      animationType={reduced ? "none" : "fade"}
      onRequestClose={onBack ?? dismiss}
      onDismiss={onDismiss}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.fill}
      >
        <Pressable accessible={false} testID="modal-backdrop" style={[styles.backdrop, { paddingTop: top + 16, paddingBottom: insets.bottom + 16 }]} onPress={dismiss}>
          {/* The system fades the window in and out; the panel also rises into its place (#613). */}
          <Enter from={{ y: 14, scale: 0.92 }} ms={300} fade={0} spring style={[styles.place, { maxWidth: MAX_WIDTH[maxWidth] }]}>
          <Pressable
            accessible={false}
            onPress={() => undefined}
            style={[styles.window, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            {title || showCloseButton ? (
              <View style={styles.header}>
                {onBack ? (
                  <Pressable hitSlop={8} accessibilityRole="button" accessibilityLabel="Wróć" testID="modal-back" onPress={onBack} style={styles.back}>
                    <Icon name="chevronLeft" size={20} color={c.text} />
                  </Pressable>
                ) : null}
                <View style={styles.titles}>
                  {title ? (
                    <Text numberOfLines={1} style={[styles.title, display(700, true), { color: c.text }]}>
                      {title}
                    </Text>
                  ) : null}
                  {subtitle ? (
                    <Text style={[styles.subtitle, { color: c.textMuted }]}>{subtitle}</Text>
                  ) : null}
                </View>
                {showCloseButton ? (
                  <Pressable
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="Zamknij"
                    onPress={onClose}
                    style={[styles.close, { backgroundColor: c.surface2 }]}
                  >
                    <Icon name="close" size={15} strokeWidth={2.5} color={c.textMuted} />
                  </Pressable>
                ) : null}
              </View>
            ) : null}
            {scroll ? (
              <ScrollView testID="modal-scroll" style={styles.scroll} keyboardShouldPersistTaps="handled" alwaysBounceVertical={false}>
                {children}
              </ScrollView>
            ) : children}
          </Pressable>
          </Enter>
        </Pressable>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  // Shrinks to the screen, so a long content scrolls instead of running off it.
  place: { width: "100%", flexShrink: 1 },
  window: { flexShrink: 1, borderRadius: 16, borderWidth: 1, padding: 20, overflow: "hidden" },
  scroll: { flexShrink: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 20,
  },
  titles: { flex: 1 },
  title: { fontFamily: pwaBarlow[700], fontSize: 20, lineHeight: 30 },
  subtitle: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  back: { width: 32, height: 32, marginLeft: -6, alignItems: "center", justifyContent: "center" },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
});
