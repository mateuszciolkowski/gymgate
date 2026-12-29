import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { WEB_URL } from "@/api/config";
import { keepDraftsOf } from "@/features/coach/clientPlanDraft";
import { useSession, useSync } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Icon, openUrl, ScreenContainer, ScreenHeader } from "@/ui";
import { ChangeEmailModal, ChangePasswordModal, EditProfileModal } from "./AccountModals";
import { DeleteAccountModal } from "./DeleteAccountModal";
import { Row, SettingsSection } from "./SettingsRow";

export const ACCOUNT_OFFLINE = "Brak internetu. Konto zmienisz po połączeniu.";

/** Settings → the profile card (PWA AccountScreen, ADR 139): the profile, password, e-mail, data and deletion (D4). */
export function AccountScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { state, session } = useSession();
  const { state: sync, offline } = useSync();
  /** Online-only account dialogs (straight to the server, never through the outbox). */
  const [account, setAccount] = useState<"profile" | "password" | "email" | null>(null);
  const closeAccount = () => setAccount(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const user = state.user;

  return (
    <ScreenContainer>
      <ScreenHeader label="Ustawienia" title="Konto" onBack={() => router.back()} />
      <View style={styles.list}>
        {offline ? (
          <Text testID="account-offline" style={[styles.note, { color: c.textMuted }]}>
            {ACCOUNT_OFFLINE}
          </Text>
        ) : null}
        <SettingsSection>
          <Row testID="settings-profile" disabled={offline} icon={<Icon name="user" color={c.textSub} />} label="Profil" desc="Imię, nazwisko, telefon" onPress={() => setAccount("profile")} />
          <Row testID="settings-password" disabled={offline} icon={<Icon name="edit" color={c.textSub} />} label="Zmiana hasła" desc="Wyloguje pozostałe urządzenia" onPress={() => setAccount("password")} />
          <Row testID="settings-email" disabled={offline} icon={<Icon name="pencil" color={c.textSub} />} label="Zmiana adresu e-mail" desc="Potwierdzisz go linkiem z wiadomości" onPress={() => setAccount("email")} />
          <Row testID="settings-export" icon={<Icon name="archive" color={c.textSub} />} label="Pobierz moje dane" desc="Otworzy stronę GymGate" onPress={() => openUrl(WEB_URL)} />
        </SettingsSection>
        <SettingsSection>
          <Row testID="settings-delete" danger chevron={false} icon={<Icon name="trash" size={18} strokeWidth={2} color={c.error} />} label="Usuń konto" onPress={() => setDeleteOpen(true)} />
        </SettingsSection>
      </View>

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
  list: { gap: 10 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
