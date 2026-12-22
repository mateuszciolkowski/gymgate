import Constants from "expo-constants";
import { useState } from "react";
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { authErrorMessage, SERVER_TEXT } from "@/features/auth/messages";
import { fonts, useTheme } from "@/theme";
import { Button, Modal, useFormDirty } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

export type FeedbackType = "BUG" | "IDEA" | "OTHER";

export interface FeedbackInput {
  type: FeedbackType;
  message: string;
  context: { client: "app"; appVersion?: string; platform?: string; screen?: string };
}

const TYPES: Array<{ value: FeedbackType; label: string }> = [
  { value: "BUG", label: "Błąd" },
  { value: "IDEA", label: "Pomysł" },
  { value: "OTHER", label: "Inne" },
];
const MAX_LENGTH = 2000;
export const SHORT_FEEDBACK = "Opisz uwagę (co najmniej 3 znaki)";

/**
 * "Zgłoś uwagę" (PWA FeedbackModal): sent as a public GitHub issue. Offline, `send` keeps the report and resolves
 * "queued": it goes out after the next sync (#144). Any other failure keeps the text in the form.
 */
export const QUEUED_FEEDBACK = "Brak połączenia. Zgłoszenie zostało zapisane i wyślemy je automatycznie, gdy wrócisz online.";
/** The rate limit refused the report (#157); it is queued like an offline one (PWA LIMITED_FEEDBACK). */
export const LIMITED_FEEDBACK = "Wysłano dużo zgłoszeń w krótkim czasie. To zgłoszenie zostało zapisane i wyślemy je automatycznie później.";
export function FeedbackModal({
  screen,
  send,
  onClose,
}: {
  /** Tab the drawer was opened from. */
  screen: string;
  send: (input: FeedbackInput) => Promise<"sent" | "queued" | "limited">;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [type, setType] = useState<FeedbackType>("BUG");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState<"sent" | "queued" | "limited" | null>(null);
  const { isDirty } = useFormDirty({ type: "BUG", message: "" }, { type, message });

  const submit = async () => {
    const text = message.trim();
    if (text.length < 3) return setError(SHORT_FEEDBACK);
    setBusy(true);
    setError("");
    try {
      const result = await send({
        type,
        message: text,
        context: {
          client: "app",
          appVersion: Constants.expoConfig?.version,
          platform: `${Platform.OS} ${Platform.Version}`,
          screen,
        },
      });
      setDone(result);
    } catch (e) {
      setError(authErrorMessage(e, SERVER_TEXT));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal scroll isOpen onClose={() => !busy && onClose()} dirty={!done && isDirty} title="Zgłoś uwagę" subtitle="Błąd, pomysł albo cokolwiek innego">
      {done ? (
        <View style={styles.form}>
          <Text testID="feedback-done" style={[styles.text, { color: c.textSub }]}>
            {done === "queued" ? QUEUED_FEEDBACK : done === "limited" ? LIMITED_FEEDBACK : "Dziękujemy! Zgłoszenie zostało wysłane."}
          </Text>
          <Button variant="secondary" onPress={onClose} testID="feedback-close">
            Zamknij
          </Button>
        </View>
      ) : (
        <View>
          <View style={[styles.switch, { backgroundColor: c.surface2 }]}>
            {TYPES.map((t) => (
              <Pressable hitSlop={HIT_SLOP_Y}
                key={t.value}
                accessibilityRole="button"
                accessibilityState={{ selected: type === t.value }}
                testID={`feedback-type-${t.value}`}
                onPress={() => setType(t.value)}
                style={[styles.switchBtn, type === t.value && { backgroundColor: c.a1 }]}
              >
                <Text style={[styles.switchText, { color: type === t.value ? c.onAccent : c.textMuted }]}>{t.label}</Text>
              </Pressable>
            ))}
          </View>
          <Text style={[styles.label, { color: c.textMuted }]}>Treść</Text>
          <TextInput
            testID="feedback-message"
            value={message}
            onChangeText={setMessage}
            editable={!busy}
            maxLength={MAX_LENGTH}
            placeholder="Co działa źle albo co warto dodać?"
            placeholderTextColor={c.textMuted}
            selectionColor={c.a1}
            multiline
            textAlignVertical="top"
            style={[styles.input, { color: c.text, backgroundColor: c.surface2, borderColor: c.borderMed }]}
          />
          <Text style={[styles.note, { color: c.textMuted }]}>Zgłoszenie będzie publiczne na GitHubie. Nie wpisuj danych osobowych.</Text>
          {error ? (
            <Text accessibilityRole="alert" testID="feedback-error" style={[styles.error, { color: c.error }]}>
              {error}
            </Text>
          ) : null}
          <View style={styles.buttons}>
            <Button variant="secondary" onPress={onClose} disabled={busy} testID="feedback-cancel" style={styles.flex}>
              Anuluj
            </Button>
            <Button onPress={() => void submit()} loading={busy} disabled={!isDirty} loadingText="Wysyłanie..." testID="feedback-submit" style={styles.flex}>
              Wyślij
            </Button>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  switch: { flexDirection: "row", padding: 2, borderRadius: 8, marginBottom: 16 },
  switchBtn: { flex: 1, alignItems: "center", paddingVertical: 6, borderRadius: 8 },
  switchText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 6 },
  input: { minHeight: 114, padding: 14, borderRadius: 12, borderWidth: 1, fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 12 },
  error: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19.5, marginTop: 12 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 16 },
  flex: { flex: 1 },
});
