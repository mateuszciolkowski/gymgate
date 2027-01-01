import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { authErrorMessage, SERVER_TEXT } from "@/features/auth/messages";
import { useSession } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, FormField, Modal, showToast, TextField } from "@/ui";

/** A coach's code, then the consent question (PWA CoachInviteDialog). Nothing is shared before "Zgadzam się" (ADR 074). */
export function CoachInviteModal({ onClose, onAccepted }: { onClose: () => void; onAccepted: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { api } = useSession().session;
  const [code, setCode] = useState("");
  const [coachName, setCoachName] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(authErrorMessage(e, SERVER_TEXT));
    }
    setBusy(false);
  };
  const check = () =>
    run(async () => {
      const res = (await api.post("/api/coach/invites/preview", { code: code.trim() })) as { data: { coachName: string } };
      setCoachName(res.data.coachName);
    });
  const accept = () =>
    run(async () => {
      await api.post("/api/coach/invites/accept", { code: code.trim(), weightAndGym: true });
      showToast(`Twój trener: ${coachName}`);
      onAccepted();
      onClose();
    });

  const problem = error ? (
    <Text accessibilityRole="alert" testID="coach-error" style={[styles.error, { color: c.error }]}>
      {error}
    </Text>
  ) : null;

  return (
    <Modal isOpen onClose={onClose} title="Trener" maxWidth="sm">
      {coachName ? (
        <View>
          <Text style={[styles.text, { color: c.textSub }]}>{`${coachName} będzie Twoim trenerem. Zobaczy Twoje plany, treningi, ustawienia treningu, wagę i siłownie. Treningów nie może zmieniać, resztę tak. Dostęp do wagi i siłowni wyłączysz w Ustawieniach.`}</Text>
          {problem}
          <View style={styles.buttons}>
            <Button testID="coach-accept" loading={busy} onPress={() => void accept()}>
              Zgadzam się
            </Button>
            <Button testID="coach-decline" variant="secondary" disabled={busy} onPress={onClose}>
              Nie teraz
            </Button>
          </View>
        </View>
      ) : (
        <View>
          <FormField label="Kod od trenera">
            <TextField testID="coach-code" accessibilityLabel="Kod od trenera" value={code} onChangeText={setCode} editable={!busy} maxLength={20} autoCapitalize="characters" autoCorrect={false} autoComplete="off" />
          </FormField>
          {problem}
          <View style={styles.buttons}>
            <Button testID="coach-check" loading={busy} disabled={!code.trim()} onPress={() => void check()}>
              Dalej
            </Button>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  error: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19.5, marginTop: 12 },
  buttons: { gap: 10, marginTop: 20 },
});
