import Constants from "expo-constants";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { logoutWithPrompt } from "@/features/auth/logout";
import { useSession, useSync } from "@/providers";
import { fonts, pwaBarlow, toBoxShadow, useTheme } from "@/theme";
import { PRIVACY_URL, TERMS_URL, WEB_URL } from "@/api/config";
import { chooseLogout, confirmAlert, Icon, openUrl, ScreenContainer, ScreenHeader, showToast, Switch } from "@/ui";
import { ChangeEmailModal, ChangePasswordModal, EditProfileModal } from "./AccountModals";
import { DeleteAccountModal } from "./DeleteAccountModal";
import { workoutsWord } from "@/domain/formatters";
import { loadProgressionSettings, loadWeeklyGoal, loadWeightStep, progressionSummary, saveProgressionSettings, saveWeeklyGoal, saveWeightStep } from "./progressionStore";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { refreshCache, refreshConfirmText } from "./settingsActions";
import { THEME_OPTIONS } from "./themeOptions";
import { ThemeSheet } from "./ThemeSheet";
import { ChoiceModal } from "./ChoiceModal";
import { MAX_WEEKLY_GOAL } from "@/domain/weeklyStreak";
import { WEIGHT_STEPS } from "@/domain/setStep";
import { formatNumber } from "@/domain/numberFormat";

export const ACCOUNT_OFFLINE = "Jesteś offline. Zmiany na koncie wymagają połączenia z internetem.";

function Row({ icon, label, desc, onPress, testID, danger, disabled, chevron = true }: { icon: ReactNode; label: string; desc?: string; onPress: () => void; testID: string; danger?: boolean; disabled?: boolean; chevron?: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={desc ? `${label}. ${desc}` : label}
      accessibilityState={{ disabled: !!disabled }}
      testID={testID}
      disabled={disabled}
      onPress={onPress}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow), opacity: disabled ? 0.5 : 1 }]}
    >
      <View style={[styles.rowIcon, { backgroundColor: danger ? "rgba(239,68,68,0.12)" : c.surface2 }]}>{icon}</View>
      <View style={styles.flex}>
        <Text numberOfLines={1} style={[styles.rowLabel, { color: danger ? c.error : c.text }]}>
          {label}
        </Text>
        {desc ? (
          <Text numberOfLines={1} style={[styles.rowDesc, { color: c.textMuted }]}>
            {desc}
          </Text>
        ) : null}
      </View>
      {chevron ? <Icon name="chevronRight" size={15} color={c.textMuted} /> : null}
    </Pressable>
  );
}

/** Settings tab (PWA MenuScreen): profile card, theme, cache refresh, logout, version; plus account deletion (D4). */
export function SettingsScreen() {
  const { theme, themeName } = useTheme();
  const c = theme.colors;
  const { state, logout, session } = useSession();
  const [progression, setProgression] = useState(loadProgressionSettings);
  const [progressionOpen, setProgressionOpen] = useState(false);
  const [weeklyGoal, setWeeklyGoal] = useState(loadWeeklyGoal);
  const [weightStep, setWeightStep] = useState(loadWeightStep);
  const [choice, setChoice] = useState<"goal" | "step" | null>(null);
  const setSuggestionsEnabled = (enabled: boolean) => {
    const next = { ...progression, enabled };
    saveProgressionSettings(next);
    setProgression(next);
  };
  const { engine, state: sync, offline } = useSync();
  /** Online-only account dialogs (straight to the server, never through the outbox). */
  const [account, setAccount] = useState<"profile" | "password" | "email" | null>(null);
  const closeAccount = () => setAccount(null);
  const [themeOpen, setThemeOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const user = state.user;
  const initials = user ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase() : "?";
  const themeLabel = THEME_OPTIONS.find((t) => t.id === themeName)?.label ?? "Ciemny";

  const refresh = async () => {
    if (!(await confirmAlert(refreshConfirmText(sync.pending)))) return;
    showToast(await refreshCache(engine).catch(() => refreshCache(null)));
  };
  const onLogout = () => logoutWithPrompt(logout, chooseLogout).catch(() => showToast("Nie udało się wylogować"));

  return (
    <ScreenContainer>
      <ScreenHeader label="Ustawienia" title="Profil i opcje" />

      {user ? (
        <View testID="profile-card" style={[styles.profile, { backgroundColor: c.surface, borderColor: c.border, boxShadow: toBoxShadow(theme.shadow) }]}>
          <View style={[styles.avatar, { backgroundColor: c.btnBg }]}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <View style={styles.flex}>
            <Text numberOfLines={1} style={[styles.name, { color: c.text }]}>
              {user.firstName} {user.lastName}
            </Text>
            <Text numberOfLines={1} style={[styles.email, { color: c.textMuted }]}>
              {user.email}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.list}>
        <Row testID="settings-theme" icon={<Icon name="themeTarget" color={c.textSub} />} label="Motyw kolorystyczny" desc={`Aktualny: ${themeLabel}`} onPress={() => setThemeOpen(true)} />
        <Switch
          testID="settings-suggestions"
          checked={progression.enabled}
          onChange={setSuggestionsEnabled}
          label="Sugestie progresu"
          description="Podpowiedź „Sugerowane” przy dodawaniu serii"
          icon={<Icon name="stats" color={progression.enabled ? c.a1 : c.textMuted} />}
        />
        {progression.enabled ? (
          <Row testID="settings-progression" icon={<Icon name="stats" color={c.textSub} />} label="Ustawienia sugestii" desc={progressionSummary(progression)} onPress={() => setProgressionOpen(true)} />
        ) : null}
        <Row testID="settings-weekly-goal" icon={<Icon name="statFlame" color={c.textSub} />} label="Cel tygodniowy" desc={`${weeklyGoal} ${workoutsWord(weeklyGoal)} w tygodniu`} onPress={() => setChoice("goal")} />
        <Row testID="settings-weight-step" icon={<Icon name="dumbbell" color={c.textSub} />} label="Krok ciężaru" desc={`Przyciski −/+ przy serii: ${formatNumber(weightStep)} kg`} onPress={() => setChoice("step")} />
        <Row testID="settings-refresh" icon={<Icon name="refresh" color={c.textSub} />} label="Odśwież dane lokalne" desc="Wyczyść dane lokalne i pobierz od nowa" onPress={() => void refresh()} />
        <View style={[styles.list, styles.gap]}>
          {offline ? (
            <Text testID="account-offline" style={[styles.note, { color: c.textMuted }]}>
              {ACCOUNT_OFFLINE}
            </Text>
          ) : null}
          <Row testID="settings-profile" disabled={offline} icon={<Icon name="user" color={c.textSub} />} label="Profil" desc="Imię, nazwisko, telefon" onPress={() => setAccount("profile")} />
          <Row testID="settings-password" disabled={offline} icon={<Icon name="edit" color={c.textSub} />} label="Zmiana hasła" desc="Wyloguje pozostałe urządzenia" onPress={() => setAccount("password")} />
          <Row testID="settings-email" disabled={offline} icon={<Icon name="pencil" color={c.textSub} />} label="Zmiana adresu e-mail" desc="Potwierdzisz go linkiem z wiadomości" onPress={() => setAccount("email")} />
        </View>
        <View style={[styles.list, styles.gap]}>
          <Text accessibilityRole="header" style={[styles.section, { color: c.textMuted }]}>
            Dokumenty
          </Text>
          <Row testID="settings-terms" icon={<Icon name="notes" color={c.textSub} />} label="Regulamin" onPress={() => openUrl(TERMS_URL)} />
          <Row testID="settings-privacy" icon={<Icon name="notes" color={c.textSub} />} label="Polityka prywatności" onPress={() => openUrl(PRIVACY_URL)} />
          <Row testID="settings-export" icon={<Icon name="archive" color={c.textSub} />} label="Pobierz moje dane" desc="W wersji przeglądarkowej: Ustawienia" onPress={() => openUrl(WEB_URL)} />
        </View>
        <View style={styles.gap}>
          <Row testID="settings-logout" danger chevron={false} icon={<Icon name="logout" size={18} strokeWidth={2} color={c.error} />} label="Wyloguj się" onPress={() => void onLogout()} />
        </View>
        <Row testID="settings-delete" danger chevron={false} icon={<Icon name="trash" size={18} strokeWidth={2} color={c.error} />} label="Usuń konto" onPress={() => setDeleteOpen(true)} />
      </View>

      <Text style={[styles.footer, { color: c.textMuted }]}>GymGate v{Constants.expoConfig?.version ?? "1.0.0"}</Text>

      <ThemeSheet isOpen={themeOpen} onClose={() => setThemeOpen(false)} />
      {progressionOpen ? (
        <ProgressionSettingsModal
          initial={progression}
          onClose={() => setProgressionOpen(false)}
          onSave={(next) => {
            const merged = { ...progression, ...next };
            saveProgressionSettings(merged);
            setProgression(merged);
            setProgressionOpen(false);
          }}
        />
      ) : null}
      {choice === "goal" ? (
        <ChoiceModal
          title="Cel tygodniowy"
          subtitle="Ile treningów w tygodniu liczy się do serii"
          options={Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => ({ value: i + 1, label: String(i + 1) }))}
          value={weeklyGoal}
          testIDPrefix="weekly-goal"
          onClose={() => setChoice(null)}
          onSave={(goal) => {
            saveWeeklyGoal(goal);
            setWeeklyGoal(goal);
            setChoice(null);
          }}
        />
      ) : null}
      {choice === "step" ? (
        <ChoiceModal
          title="Krok ciężaru"
          subtitle="O ile zmieniają ciężar przyciski −/+ przy serii"
          options={WEIGHT_STEPS.map((s) => ({ value: s, label: `${formatNumber(s)} kg` }))}
          value={weightStep}
          testIDPrefix="weight-step"
          onClose={() => setChoice(null)}
          onSave={(step) => {
            saveWeightStep(step);
            setWeightStep(step);
            setChoice(null);
          }}
        />
      ) : null}
      {account === "profile" && user ? <EditProfileModal user={user} session={session} onClose={closeAccount} /> : null}
      {account === "password" ? <ChangePasswordModal session={session} onClose={closeAccount} /> : null}
      {account === "email" ? <ChangeEmailModal session={session} onClose={closeAccount} /> : null}
      <DeleteAccountModal
        isOpen={deleteOpen}
        pending={sync.pending}
        onClose={() => setDeleteOpen(false)}
        onConfirm={async (password) => {
          await session.deleteAccount(password);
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
  avatarText: { fontFamily: pwaBarlow[800], fontSize: 18, lineHeight: 27, color: "#ffffff" },
  name: { fontFamily: pwaBarlow[700], fontSize: 17, lineHeight: 25.5 },
  email: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  list: { gap: 10 },
  gap: { marginTop: 8 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  section: { fontFamily: fonts.dmSans[700], fontSize: 11, lineHeight: 16.5, letterSpacing: 0.55, textTransform: "uppercase" },
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 44, paddingVertical: 14, paddingHorizontal: 16, borderRadius: 16, borderWidth: 1 },
  rowIcon: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  rowDesc: { fontFamily: fonts.dmSans[400], fontSize: 11, lineHeight: 16.5, marginTop: 2 },
  footer: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, textAlign: "center", marginTop: 32 },
});
