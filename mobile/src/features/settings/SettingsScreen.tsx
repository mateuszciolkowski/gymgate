import Constants from "expo-constants";
import { useState } from "react";
import { Share, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { BecomeCoachRow, CoachRow } from "@/features/coach";
import { keepDraftsOf } from "@/features/coach/clientPlanDraft";
import { logoutWithPrompt } from "@/features/auth/logout";
import { TOUR_TOPICS } from "@/domain/tour";
import { useRunTour } from "@/features/tour";
import { useDb, useSession, useSync } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { PRIVACY_URL, TERMS_URL, WEB_URL } from "@/api/config";
import { chooseLogout, confirmAlert, Icon, openUrl, ScreenContainer, ScreenHeader, showRetryToast, showToast } from "@/ui";
import { ChangeEmailModal, ChangePasswordModal, EditProfileModal } from "./AccountModals";
import { DeleteAccountModal } from "./DeleteAccountModal";
import { Row, SettingsSection } from "./SettingsRow";
import { REFRESH_FAILED, refreshCache, refreshConfirmText, shareWorkoutsCsv } from "./settingsActions";
import { themeLabel as labelOf } from "./themeOptions";
import { ThemeSheet } from "./ThemeSheet";

/** App version and native build ("1.0.0 (build 12)"); updates come from a new store build, so there is no update check (D-87). */
export const versionText = (): string => {
  const version = Constants.expoConfig?.version ?? "1.0.0";
  const build = Constants.platform?.ios?.buildNumber ?? Constants.platform?.android?.versionCode;
  return build ? `Wersja ${version} (build ${build})` : `Wersja ${version}`;
};

export const ACCOUNT_OFFLINE = "Jesteś offline. Zmiany na koncie wymagają połączenia z internetem.";

/** Settings tab (PWA MenuScreen, ADR 054): profile card; Preferencje, Konto, Twoje dane, Aplikacja; logout and account deletion (D4). */
export function SettingsScreen() {
  const { theme, themeName, followSystem, display } = useTheme();
  const c = theme.colors;
  const { state, logout, session } = useSession();
  const router = useRouter();
  const { db } = useDb();
  const runTour = useRunTour();
  // Export, refresh and logout do not go through the outbox, so a failure offers "Ponów" (#208).
  const exportCsv = (): Promise<void> =>
    shareWorkoutsCsv(db, (c) => Share.share(c)).catch(() => showRetryToast("Nie udało się wyeksportować treningów", () => void exportCsv()));
  const { engine, state: sync, offline } = useSync();
  /** Online-only account dialogs (straight to the server, never through the outbox). */
  const [account, setAccount] = useState<"profile" | "password" | "email" | null>(null);
  const closeAccount = () => setAccount(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const user = state.user;
  const initials = user ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() : "?";
  const themeLabel = labelOf(themeName);

  const runRefresh = async (): Promise<void> => {
    const message = await refreshCache(engine).catch(() => refreshCache(null));
    if (message === REFRESH_FAILED) showRetryToast(message, () => void runRefresh());
    else showToast(message);
  };
  const refresh = async () => {
    if (!(await confirmAlert(refreshConfirmText(sync.pending)))) return;
    await runRefresh();
  };
  const onLogout = (): Promise<void> =>
    logoutWithPrompt(logout, chooseLogout).catch(() => showRetryToast("Nie udało się wylogować", () => void onLogout()));

  return (
    <ScreenContainer>
      <ScreenHeader title="Ustawienia" />

      {user ? (
        <View testID="profile-card" style={[styles.profile, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
          <View style={[styles.avatar, { backgroundColor: c.btnBg }]}>
            <Text style={[styles.avatarText, display(800), { color: c.onAccent }]}>{initials}</Text>
          </View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.name, display(700), { color: c.text }]}>
              {user.firstName} {user.lastName}
            </Text>
            <Text numberOfLines={1} style={[styles.email, { color: c.textMuted }]}>
              {user.email}
            </Text>
          </View>
        </View>
      ) : null}

      {/* Preferences, the account, the user's data, the app (ADR 054) */}
      <View style={styles.list}>
        <SettingsSection title="Preferencje">
          <Row testID="settings-training" icon={<Icon name="dumbbell" color={c.textSub} />} label="Trening" desc="Sugestie, przerwa, cel tygodniowy, waga" onPress={() => router.push("/training-settings")} />
          <Row testID="settings-theme" icon={<Icon name="themeTarget" color={c.textSub} />} label="Motyw kolorystyczny" desc={`Aktualny: ${themeLabel}${followSystem ? ", jak telefon" : ""}`} onPress={() => setThemeOpen(true)} />
        </SettingsSection>
        <SettingsSection title="Konto">
          {offline ? (
            <Text testID="account-offline" style={[styles.note, { color: c.textMuted }]}>
              {ACCOUNT_OFFLINE}
            </Text>
          ) : null}
          <Row testID="settings-profile" disabled={offline} icon={<Icon name="user" color={c.textSub} />} label="Profil" desc="Imię, nazwisko, telefon" onPress={() => setAccount("profile")} />
          <Row testID="settings-password" disabled={offline} icon={<Icon name="edit" color={c.textSub} />} label="Zmiana hasła" desc="Wyloguje pozostałe urządzenia" onPress={() => setAccount("password")} />
          <Row testID="settings-email" disabled={offline} icon={<Icon name="pencil" color={c.textSub} />} label="Zmiana adresu e-mail" desc="Potwierdzisz go linkiem z wiadomości" onPress={() => setAccount("email")} />
          <Row testID="settings-export" icon={<Icon name="archive" color={c.textSub} />} label="Pobierz moje dane" desc="W wersji przeglądarkowej: Ustawienia → Konto" onPress={() => openUrl(WEB_URL)} />
        </SettingsSection>
        <SettingsSection title="Twoje dane">
          <CoachRow />
          <BecomeCoachRow />
          <Row testID="settings-export-csv" icon={<Icon name="archive" color={c.textSub} />} label="Eksportuj treningi (CSV)" desc="Plik do Excela" onPress={() => void exportCsv()} />
          <Row testID="settings-refresh" icon={<Icon name="refresh" color={c.textSub} />} label="Odśwież dane lokalne" desc="Pobierz wszystko od nowa" onPress={() => void refresh()} />
        </SettingsSection>
        <SettingsSection title="Samouczek">
          {TOUR_TOPICS.map((t) => (
            <Row key={t.id} testID={`settings-tour-${t.id}`} icon={<Icon name="eye" color={c.textSub} />} label={t.label} desc={t.desc} onPress={() => runTour(t.id)} />
          ))}
        </SettingsSection>
        <SettingsSection title="Aplikacja">
          <Row testID="settings-version" chevron={false} icon={<Icon name="settings" color={c.textSub} />} label="Wersja aplikacji" desc={versionText()} />
          <Row testID="settings-terms" icon={<Icon name="notes" color={c.textSub} />} label="Regulamin" onPress={() => openUrl(TERMS_URL)} />
          <Row testID="settings-privacy" icon={<Icon name="notes" color={c.textSub} />} label="Polityka prywatności" onPress={() => openUrl(PRIVACY_URL)} />
        </SettingsSection>
        <View style={styles.gap}>
          <Row testID="settings-logout" danger chevron={false} icon={<Icon name="logout" size={18} strokeWidth={2} color={c.error} />} label="Wyloguj się" onPress={() => void onLogout()} />
        </View>
        <Row testID="settings-delete" danger chevron={false} icon={<Icon name="trash" size={18} strokeWidth={2} color={c.error} />} label="Usuń konto" onPress={() => setDeleteOpen(true)} />
      </View>

      <Text style={[styles.footer, { color: c.textMuted }]}>GymGate v{Constants.expoConfig?.version ?? "1.0.0"}</Text>

      <ThemeSheet isOpen={themeOpen} onClose={() => setThemeOpen(false)} />
      {account === "profile" && user ? <EditProfileModal user={user} session={session} onClose={closeAccount} /> : null}
      {account === "password" ? <ChangePasswordModal session={session} onClose={closeAccount} /> : null}
      {account === "email" ? <ChangeEmailModal session={session} onClose={closeAccount} /> : null}
      <DeleteAccountModal
        isOpen={deleteOpen}
        pending={sync.pending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async (password) => {
          await session.deleteAccount(password);
          if (user) keepDraftsOf(user.id, []);
          setDeleteOpen(false);
        }}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  profile: { flexDirection: "row", alignItems: "center", gap: 14, borderRadius: 16, borderWidth: 1, padding: 16, marginBottom: 20 },
  avatar: { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  avatarText: { fontFamily: pwaBarlow[800], fontSize: 18, lineHeight: 27 },
  name: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 25.5 },
  email: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  list: { gap: 10 },
  gap: { marginTop: 8 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  footer: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 32 },
});
