import { StyleSheet, Text, View } from "react-native";
import { logoutWithPrompt } from "@/features/auth/logout";
import { useSession, useSync } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, chooseLogout, LoadingBlock, showRetryToast } from "@/ui";

/** Shown after the first login until the first snapshot is stored (PLAN 3). */
export function DownloadScreen() {
  const { theme } = useTheme();
  const { engine, state, offline } = useSync();
  const { logout } = useSession();
  const c = theme.colors;
  const failed = offline || state.status === "error";
  const onLogout = (): Promise<void> =>
    logoutWithPrompt(logout, chooseLogout).catch(() => showRetryToast("Nie udało się wylogować", () => void onLogout()));
  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <LoadingBlock text="Pobieranie danych..." />
      <View style={styles.bottom}>
        <Text style={[styles.hint, { color: failed ? c.error : c.textMuted }]}>
          {failed ? "Nie udało się pobrać danych. Ponawiam próbę..." : "To zajmie chwilę przy pierwszym logowaniu."}
        </Text>
        {failed ? (
          <View style={styles.actions}>
            <Button testID="download-retry" onPress={() => engine?.requestSync("manual")}>
              Spróbuj ponownie
            </Button>
            <Button testID="download-logout" variant="ghost" onPress={() => void onLogout()}>
              Wyloguj się
            </Button>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center" },
  bottom: { position: "absolute", bottom: 48, left: 24, right: 24, alignItems: "center", gap: 16 },
  hint: { textAlign: "center", fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  actions: { alignSelf: "stretch", gap: 8 },
});
