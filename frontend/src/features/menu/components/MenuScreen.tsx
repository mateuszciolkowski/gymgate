import { showToast } from "@/utils/toast";
import { memo, useState } from "react";
import { Switch } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useData, CacheResetRefusedError } from "@/contexts/data";
import type { Theme } from "@/hooks/useTheme";
import { loadProgressionSettings, loadWeeklyGoal, loadWeightStep, progressionSummary, saveProgressionSettings, saveWeeklyGoal, saveWeightStep } from "@/utils/progressionStore";
import { workoutsWord } from "@/utils/plural";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { THEMES } from "./themeOptions";
import { ThemePicker } from "./ThemePicker";
import { ChoiceModal } from "./ChoiceModal";
import { MAX_WEEKLY_GOAL } from "@/utils/weeklyStreak";
import { WEIGHT_STEPS } from "@/utils/setStep";
import { formatNumber } from "@/utils/numberFormat";

interface MenuScreenProps {
  theme: Theme;
  setTheme: (t: Theme) => void;
  onOpenAccount: () => void;
}

export const MenuScreen = memo(function MenuScreen({ theme, setTheme, onOpenAccount }: MenuScreenProps) {
  const { user, logout } = useAuth();
  const { resetLocalCache } = useData();
  const [showThemePicker, setShowThemePicker] = useState(false);
  const [progression, setProgression] = useState(loadProgressionSettings);
  const [showProgression, setShowProgression] = useState(false);
  const [weeklyGoal, setWeeklyGoal] = useState(loadWeeklyGoal);
  const [weightStep, setWeightStep] = useState(loadWeightStep);
  const [choice, setChoice] = useState<"goal" | "step" | null>(null);

  const currentThemeLabel = THEMES.find((t) => t.id === theme)?.label ?? "Ciemny";

  const setSuggestionsEnabled = (enabled: boolean) => {
    const next = { ...progression, enabled };
    saveProgressionSettings(next);
    setProgression(next);
  };

  const items = [
    {
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/>
          <circle cx="12" cy="7" r="4"/>
        </svg>
      ),
      label: "Konto",
      desc: "Profil, hasło, e-mail, Twoje dane",
      onClick: onOpenAccount,
    },
    {
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="4"/>
          <circle cx="12" cy="12" r="9"/>
          <circle cx="12" cy="12" r="1" fill="currentColor"/>
        </svg>
      ),
      label: "Motyw kolorystyczny",
      desc: `Aktualny: ${currentThemeLabel}`,
      onClick: () => setShowThemePicker(true),
    },
    {
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
          <polyline points="17 6 23 6 23 12"/>
        </svg>
      ),
      label: "Ustawienia sugestii",
      desc: progressionSummary(progression),
      onClick: () => setShowProgression(true),
      hidden: !progression.enabled,
    },
    {
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2s-5 6-5 11a5 5 0 0010 0C17 8 12 2 12 2z"/>
        </svg>
      ),
      label: "Cel tygodniowy",
      desc: `${weeklyGoal} ${workoutsWord(weeklyGoal)} w tygodniu`,
      onClick: () => setChoice("goal"),
    },
    {
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <line x1="12" y1="5" x2="12" y2="19"/>
          <line x1="5" y1="12" x2="19" y2="12"/>
        </svg>
      ),
      label: "Krok ciężaru",
      desc: `Przyciski −/+ przy serii: ${formatNumber(weightStep)} kg`,
      onClick: () => setChoice("step"),
    },
    {
      icon: (
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <polyline points="23 4 23 10 17 10"/>
          <polyline points="1 20 1 14 7 14"/>
          <path d="M3.51 9a9 9 0 0114.13-3.36L23 10M1 14l5.36 4.36A9 9 0 0020.49 15"/>
        </svg>
      ),
      label: "Odśwież dane lokalne",
      desc: "Wyczyść dane lokalne i pobierz od nowa",
      onClick: async () => {
        const confirmed = confirm(
          "Pobrać świeże dane z serwera i zaktualizować lokalną bazę?",
        );
        if (!confirmed) return;

        try {
          await resetLocalCache();
          showToast("Pomyślnie zsynchronizowano dane z serwerem.");
        } catch (error) {
          // resetLocalCache refuses (offline / unsynced changes) with a
          // user-facing message.
          showToast(
            error instanceof CacheResetRefusedError
              ? error.message
              : "Nie udało się zresetować lokalnych danych.",
          );
        }
      },
    },
  ];

  const initials = user
    ? `${user.firstName[0]}${user.lastName[0]}`.toUpperCase()
    : "?";

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      {/* Header */}
      <div className="mb-5">
        <p
          className="text-[11px] font-bold uppercase tracking-[0.12em] mb-0.5"
          style={{ color: "var(--gg-text-muted)" }}
        >
          Ustawienia
        </p>
        <h1
          className="font-barlow font-extrabold text-[30px] tracking-tight leading-none"
          style={{ color: "var(--gg-text)" }}
        >
          Profil i opcje
        </h1>
      </div>

      {/* Profile card */}
      {user && (
        <div
          className="flex items-center gap-3.5 rounded-2xl p-4 mb-5"
          style={{
            background: "var(--gg-surface)",
            border: "1px solid var(--gg-border)",
            boxShadow: "var(--gg-shadow)",
          }}
        >
          <div
            className="flex items-center justify-center rounded-xl font-barlow font-extrabold text-[18px] text-white flex-shrink-0"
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
          </div>
        </div>
      )}

      {/* Menu items */}
      <div className="flex flex-col gap-2.5">
        <Switch
          checked={progression.enabled}
          onChange={setSuggestionsEnabled}
          label="Sugestie progresu"
          description="Podpowiedź „Sugerowane” przy dodawaniu serii"
          icon={
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={progression.enabled ? "var(--gg-a1)" : "var(--gg-text-muted)"} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/>
              <polyline points="17 6 23 6 23 12"/>
            </svg>
          }
        />
        {items.filter((item) => !item.hidden).map((item, i) => (
          <button
            key={i}
            onClick={item.onClick}
            className="flex items-center gap-3.5 w-full text-left rounded-2xl transition-all duration-150 active:scale-[0.99] border-none cursor-pointer"
            style={{
              padding: "14px 16px",
              background: "var(--gg-surface)",
              border: "1px solid var(--gg-border)",
              boxShadow: "var(--gg-shadow)",
            }}
          >
            <div
              className="flex items-center justify-center flex-shrink-0 rounded-xl"
              style={{ width: 38, height: 38, background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}
            >
              {item.icon}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-bold truncate" style={{ color: "var(--gg-text)" }}>
                {item.label}
              </div>
              <div className="text-[11px] mt-0.5 truncate" style={{ color: "var(--gg-text-muted)" }}>
                {item.desc}
              </div>
            </div>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 18l6-6-6-6"/>
            </svg>
          </button>
        ))}

        {/* Logout */}
        <button
          onClick={() => logout()}
          className="flex items-center gap-3.5 w-full text-left cursor-pointer rounded-2xl mt-2 transition-all duration-150 active:scale-[0.99] border-none"
          style={{
            padding: "14px 16px",
            background: "var(--gg-surface)",
            border: "1px solid var(--gg-border)",
            boxShadow: "var(--gg-shadow)",
          }}
        >
          <div
            className="flex items-center justify-center flex-shrink-0 rounded-xl"
            style={{ width: 38, height: 38, background: "rgba(239,68,68,0.12)", color: "var(--gg-error)" }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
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

      <div className="mt-8 text-center text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
        GymGate v{__APP_VERSION__}
      </div>

      {showProgression && (
        <ProgressionSettingsModal
          initial={progression}
          onClose={() => setShowProgression(false)}
          onSave={(next) => {
            const merged = { ...progression, ...next };
            saveProgressionSettings(merged);
            setProgression(merged);
            setShowProgression(false);
          }}
        />
      )}

      {choice === "goal" && (
        <ChoiceModal
          title="Cel tygodniowy"
          subtitle="Ile treningów w tygodniu liczy się do serii"
          options={Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => ({ value: i + 1, label: String(i + 1) }))}
          value={weeklyGoal}
          onClose={() => setChoice(null)}
          onSave={(goal) => {
            saveWeeklyGoal(goal);
            setWeeklyGoal(goal);
            setChoice(null);
          }}
        />
      )}

      {choice === "step" && (
        <ChoiceModal
          title="Krok ciężaru"
          subtitle="O ile zmieniają ciężar przyciski −/+ przy serii"
          options={WEIGHT_STEPS.map((s) => ({ value: s, label: `${formatNumber(s)} kg` }))}
          value={weightStep}
          onClose={() => setChoice(null)}
          onSave={(step) => {
            saveWeightStep(step);
            setWeightStep(step);
            setChoice(null);
          }}
        />
      )}

      {showThemePicker && (
        <ThemePicker theme={theme} setTheme={setTheme} onClose={() => setShowThemePicker(false)} />
      )}
    </div>
  );
});
