import Constants from "expo-constants";
import { useReducer, useState } from "react";
import { Pressable, Share, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { BecomeCoachRow, CoachRow } from "@/features/coach";
import { logoutWithPrompt } from "@/features/auth/logout";
import { getDefaultGym, getProfile } from "@/db/repositories";
import { workoutsWord } from "@/domain/formatters";
import { useDb, useDbQuery, useSession, useSync } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { PRIVACY_URL, TERMS_URL } from "@/api/config";
import { chooseLogout, confirmAlert, Icon, openUrl, ScreenContainer, ScreenHeader, showRetryToast, showToast, tourTarget, useTourPress } from "@/ui";
import { goalHistory, loadProgressionSettings, loadRestEnabled, loadRestSeconds } from "./progressionStore";
import { Row, SettingsSection } from "./SettingsRow";
import { REFRESH_FAILED, refreshCache, refreshConfirmText, shareWorkoutsCsv } from "./settingsActions";
import { themeLabel as labelOf } from "./themeOptions";
import { ThemeSheet } from "./ThemeSheet";
import type { SettingsPart } from "./TrainingSettingsScreen";

/** App version and native build ("1.0.0 (build 12)"); updates come from a new store build, so there is no update check (D-87). */
export const versionText = (): string => {
  const version = Constants.expoConfig?.version ?? "1.0.0";
  const build = Constants.platform?.ios?.buildNumber ?? Constants.platform?.android?.versionCode;
  return build ? `Wersja ${version} (build ${build})` : `Wersja ${version}`;
};

/** Settings tab (PWA MenuScreen, ADR 139): the profile card opens the account; the training, the app, the coach, the user's data; logout. */
export function SettingsScreen() {
  const { theme, themeName, followSystem, display } = useTheme();
  const c = theme.colors;
  const { state, logout } = useSession();
  const router = useRouter();
  const { db } = useDb();
  // Export, refresh and logout do not go through the outbox, so a failure offers "Ponów" (#208).
  const exportCsv = (): Promise<void> =>
    shareWorkoutsCsv(db, (c) => Share.share(c)).catch(() => showRetryToast("Nie udało się wyeksportować treningów", () => void exportCsv()));
  const { engine, state: sync } = useSync();
  const [themeOpen, setThemeOpen] = useState(false);
  const user = state.user;
  const initials = user ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() : "?";
  const themeLabel = labelOf(themeName);

  const runRefresh = async (): Promise<void> => {
    const message = await refreshCache(engine).catch(() => refreshCache(null));
    if (message === REFRESH_FAILED) showRetryToast(message, () => void runRefresh());
    else showToast(message);
  };
  const refresh = async () => {
    if (!(await confirmAlert(refreshConfirmText(sync.pending), "Pobierz"))) return;
    await runRefresh();
  };
  const onLogout = (): Promise<void> =>
    logoutWithPrompt(logout, chooseLogout).catch(() => showRetryToast("Nie udało się wylogować", () => void onLogout()));

  // The rows show what is set now, so they are read again after coming back.
  const [, refreshRows] = useReducer((n: number) => n + 1, 0);
  useFocusEffect(refreshRows);
  const weeklyGoal = goalHistory(useDbQuery(getProfile)?.weeklyGoals).at(-1)?.goal ?? 1;
  const defaultGym = useDbQuery(getDefaultGym);
  const open = (part: SettingsPart) => router.push({ pathname: "/training-settings", params: { part } });
  useTourPress("training", () => open("hints"));

  return (
    <ScreenContainer>
      <ScreenHeader title="Ustawienia" />

      {user ? (
        <Pressable testID="profile-card" accessibilityRole="button" accessibilityLabel={`Konto. ${user.firstName} ${user.lastName}`} onPress={() => router.push("/account")} style={[styles.profile, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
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
            <Text style={[styles.email, { color: c.a1 }]}>Profil, hasło, e-mail</Text>
          </View>
          <Icon name="chevronRight" size={15} color={c.textMuted} />
        </Pressable>
      ) : null}

      <View style={styles.list}>
        <SettingsSection title="Trening">
          <View {...tourTarget("training")}>
            <Row
              testID="settings-hints"
              icon={<Icon name="clock" color={c.textSub} />}
              label="Podpowiedzi i przerwa"
              desc={`Podpowiedzi ${loadProgressionSettings().enabled ? "włączone" : "wyłączone"}, ${loadRestEnabled() ? `przerwa ${loadRestSeconds()} s` : "bez przerwy"}`}
              onPress={() => open("hints")}
            />
          </View>
          <Row testID="settings-goal" icon={<Icon name="statFlame" color={c.textSub} />} label="Cel i waga" desc={`${weeklyGoal} ${workoutsWord(weeklyGoal)} w tygodniu`} onPress={() => open("goal")} />
          <Row testID="settings-gym" icon={<Icon name="dumbbell" color={c.textSub} />} label="Siłownia i jednostki" desc={defaultGym?.name ?? "Bez domyślnej siłowni"} onPress={() => open("gym")} />
        </SettingsSection>
        <SettingsSection title="Aplikacja">
          <Row testID="settings-theme" icon={<Icon name="themeTarget" color={c.textSub} />} label="Wygląd" desc={`${themeLabel}${followSystem ? ", jak telefon" : ""}`} onPress={() => setThemeOpen(true)} />
          <Row testID="settings-knowledge" icon={<Icon name="book" color={c.textSub} />} label="Wiedza o treningu" desc="Krótkie artykuły ze źródłami" onPress={() => router.push("/knowledge")} />
          <Row testID="settings-version" chevron={false} icon={<Icon name="settings" color={c.textSub} />} label="Wersja aplikacji" desc={versionText()} />
          <Row testID="settings-terms" icon={<Icon name="notes" color={c.textSub} />} label="Regulamin" onPress={() => openUrl(TERMS_URL)} />
          <Row testID="settings-privacy" icon={<Icon name="notes" color={c.textSub} />} label="Polityka prywatności" onPress={() => openUrl(PRIVACY_URL)} />
        </SettingsSection>
        <SettingsSection title="Trener">
          <CoachRow />
          <BecomeCoachRow />
        </SettingsSection>
        <SettingsSection title="Twoje dane">
          <Row testID="settings-export-csv" icon={<Icon name="archive" color={c.textSub} />} label="Pobierz treningi" desc="Plik do Excela" onPress={() => void exportCsv()} />
          <Row testID="settings-refresh" icon={<Icon name="refresh" color={c.textSub} />} label="Pobierz dane od nowa" desc="Gdy coś się nie zgadza" onPress={() => void refresh()} />
        </SettingsSection>
        <View style={styles.gap}>
          <Row testID="settings-logout" danger chevron={false} icon={<Icon name="logout" size={18} strokeWidth={2} color={c.error} />} label="Wyloguj się" onPress={() => void onLogout()} />
        </View>
      </View>

      <ThemeSheet isOpen={themeOpen} onClose={() => setThemeOpen(false)} />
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
});
