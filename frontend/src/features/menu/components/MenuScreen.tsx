import { showRetryToast, showToast } from "@/utils/toast";
import { memo, useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData, CacheResetRefusedError } from "@/contexts/data";
import { ConfirmModal } from "@/components/ui";
import { useLogout } from "@/hooks/useLogout";
import type { Theme } from "@/hooks/useTheme";
import { BecomeCoachRow, CoachRow } from "@/features/coach";
import { themeLabel } from "./themeOptions";
import { ThemePicker } from "./ThemePicker";
import { downloadWorkoutsCsv } from "@/utils/workoutsCsv";
import { SettingsRow, SettingsSection } from "./SettingsRow";
import type { SettingsPart } from "@/types/navigation";
import { useGyms } from "@/utils/gyms";
import { workoutsWord } from "@/utils/plural";
import { goalHistory, loadProgressionSettings, loadRestEnabled, loadRestSeconds } from "@/utils/progressionStore";
import { applyPwaUpdate, checkForPwaUpdate, subscribePwaUpdate, type PwaUpdateCheck } from "@/utils/pwaUpdate";


const REFRESH_CONFIRM = "Pobierzemy Twoje treningi i plany z serwera jeszcze raz. Nic nie zginie.";
const VERSION_TEXT = `Wersja ${__APP_VERSION__} · ${__APP_BUILD_DATE__}`;
const CHECK_MESSAGES: Record<Exclude<PwaUpdateCheck, "update">, string> = {
  latest: "Masz najnowszą wersję",
  offline: "Brak połączenia",
  unsupported: "Ta przeglądarka nie sprawdza aktualizacji",
};

interface MenuScreenProps {
  theme: Theme;
  setTheme: (t: Theme) => void;
  followSystem: boolean;
  setFollowSystem: (on: boolean) => void;
  onOpenAccount: () => void;
  onOpenTraining: (part: SettingsPart) => void;
  onOpenKnowledge: () => void;
  onOpenClients: () => void;
  onOpenAdmin: () => void;
  /** Starts a tutorial (ADR 100). */
}

export const MenuScreen = memo(function MenuScreen({ theme, setTheme, followSystem, setFollowSystem, onOpenAccount, onOpenTraining, onOpenKnowledge, onOpenClients, onOpenAdmin }: MenuScreenProps) {
  const { user } = useAuth();
  const { logout, dialog: logoutDialog } = useLogout();
  const { resetLocalCache, workouts, isOnline } = useData();
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [askRefresh, setAskRefresh] = useState(false);
  const [updateReady, setUpdateReady] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => subscribePwaUpdate(setUpdateReady), []);

  const checkUpdate = async () => {
    setChecking(true);
    const result = await checkForPwaUpdate();
    setChecking(false);
    if (result === "update") setUpdateReady(true);
    else showToast(CHECK_MESSAGES[result]);
  };
  const onUpdateRow = () => {
    if (updateReady) void applyPwaUpdate();
    else if (!checking) void checkUpdate();
  };

  const refreshLocalData = async () => {
    try {
      await resetLocalCache();
      showToast("Dane są aktualne.");
    } catch (error) {
      // resetLocalCache refuses (offline / unsynced changes) with a user-facing message; anything else may pass on retry.
      if (error instanceof CacheResetRefusedError) showToast(error.message);
      else showRetryToast("Nie udało się pobrać danych. Spróbuj ponownie.", () => void refreshLocalData());
    }
  };

  const weeklyGoal = goalHistory(user?.weeklyGoals).at(-1)?.goal ?? 1;
  const defaultGym = useGyms().find((g) => g.id === user?.defaultGymId);
  const initials = user
    ? `${user.firstName[0] ?? ""}${user.lastName[0] ?? ""}`.toUpperCase()
    : "?";

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-5">
        <h1
          className="gg-screen-title font-barlow font-extrabold text-[30px] tracking-tight leading-none"
          style={{ color: "var(--gg-text)" }}
        >
          Ustawienia
        </h1>
      </div>

      {/* Profile card */}
      {user && (
        <button
          type="button"
          onClick={onOpenAccount}
          className="gg-card gg-look-panel gg-look-shadow flex items-center gap-3.5 w-full text-left rounded-2xl p-4 mb-5 border-none cursor-pointer transition-all duration-150 active:scale-[0.99]"
        >
          <div
            className="flex items-center justify-center rounded-xl font-barlow font-extrabold text-[18px] text-[var(--gg-on-accent)] flex-shrink-0"
            style={{
              width: 48,
              height: 48,
              background: "var(--gg-btn-bg)",
            }}
          >
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-barlow font-bold text-[17px] truncate" style={{ color: "var(--gg-text)" }}>
              {user.firstName} {user.lastName}
            </div>
            <div className="text-[12px] truncate" style={{ color: "var(--gg-text-muted)" }}>
              {user.email}
            </div>
            <div className="text-label mt-1" style={{ color: "var(--gg-a1)" }}>
              Profil, hasło, e-mail
            </div>
          </div>
          <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M9 18l6-6-6-6"/>
          </svg>
        </button>
      )}

      {/* Settings (ADR 139): the training, the app, the coach, the user's data; the account opens from the profile card */}
      <div className="flex flex-col gap-2.5">
        <SettingsSection title="Trening">
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="13" r="8"/><polyline points="12 9 12 13 14.5 14.5"/><line x1="9" y1="2" x2="15" y2="2"/></svg>}
            label="Podpowiedzi i przerwa"
            desc={`Podpowiedzi ${loadProgressionSettings().enabled ? "włączone" : "wyłączone"}, ${loadRestEnabled() ? `przerwa ${loadRestSeconds()} s` : "bez przerwy"}`}
            onClick={() => onOpenTraining("hints")}
            tour="training"
          />
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2s-5 6-5 11a5 5 0 0010 0C17 8 12 2 12 2z"/></svg>}
            label="Cel i waga"
            desc={`${weeklyGoal} ${workoutsWord(weeklyGoal)} w tygodniu`}
            onClick={() => onOpenTraining("goal")}
          />
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>}
            label="Siłownia i jednostki"
            desc={defaultGym?.name ?? "Bez domyślnej siłowni"}
            onClick={() => onOpenTraining("gym")}
          />
        </SettingsSection>

        <SettingsSection title="Aplikacja">
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>}
            label="Wygląd"
            desc={`${themeLabel(theme)}${followSystem ? ", jak telefon" : ""}`}
            onClick={() => setShowThemePicker(true)}
          />
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20"/></svg>}
            label="Wiedza o treningu"
            desc="Krótkie artykuły ze źródłami"
            onClick={onOpenKnowledge}
          />
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3v12"/><polyline points="7 10 12 15 17 10"/><path d="M5 21h14"/></svg>}
            label={updateReady ? "Zainstaluj nową wersję" : "Sprawdź aktualizację"}
            desc={updateReady ? "Jest nowa wersja aplikacji" : checking ? "Sprawdzanie…" : VERSION_TEXT}
            onClick={onUpdateRow}
          />
        </SettingsSection>

        <SettingsSection title="Trener">
          <CoachRow isOnline={isOnline} />
          <BecomeCoachRow onOpen={onOpenClients} />
        </SettingsSection>

        <SettingsSection title="Twoje dane">
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>}
            label="Pobierz treningi"
            desc="Plik do Excela"
            onClick={() => downloadWorkoutsCsv(workouts)}
          />
          <SettingsRow
            icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><polyline points="23 4 23 10 17 10"/><polyline points="1 20 1 14 7 14"/><path d="M3.51 9a9 9 0 0114.13-3.36L23 10M1 14l5.36 4.36A9 9 0 0020.49 15"/></svg>}
            label="Pobierz dane od nowa"
            desc="Gdy coś się nie zgadza"
            onClick={() => setAskRefresh(true)}
          />
        </SettingsSection>

        {user?.isAdmin && (
          <SettingsSection title="Administracja">
            <SettingsRow
              icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 3v5c0 4.5-3 8.2-7 10-4-1.8-7-5.5-7-10V6z"/><path d="M9 12l2 2 4-4"/></svg>}
              label="Narzędzia administratora"
              desc="Osoby, ćwiczenia, plany i siłownie"
              onClick={onOpenAdmin}
            />
          </SettingsSection>
        )}

        {/* Logout */}
        <button
          onClick={() => logout()}
          className="gg-list-row gg-look-panel gg-look-shadow flex items-center gap-3.5 w-full text-left cursor-pointer rounded-2xl mt-2 transition-all duration-150 active:scale-[0.99] border-none"
          style={{ padding: "14px 16px" }}
        >
          <div
            className="flex items-center justify-center flex-shrink-0 rounded-xl"
            style={{ width: 38, height: 38, background: "rgba(239,68,68,0.12)", color: "var(--gg-error)" }}
          >
            <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/>
              <polyline points="16 17 21 12 16 7"/>
              <line x1="21" y1="12" x2="9" y2="12"/>
            </svg>
          </div>
          <div className="flex-1">
            <div className="text-[14px] font-bold" style={{ color: "var(--gg-error)" }}>
              Wyloguj się
            </div>
          </div>
        </button>
      </div>

      {showThemePicker && (
        <ThemePicker theme={theme} setTheme={setTheme} followSystem={followSystem} setFollowSystem={setFollowSystem} onClose={() => setShowThemePicker(false)} />
      )}

      <ConfirmModal
        title="Pobierz dane od nowa"
        message={askRefresh ? REFRESH_CONFIRM : null}
        confirmLabel="Pobierz"
        confirmVariant="primary"
        onConfirm={() => {
          setAskRefresh(false);
          void refreshLocalData();
        }}
        onClose={() => setAskRefresh(false)}
      />
      {logoutDialog}
    </div>
  );
});
