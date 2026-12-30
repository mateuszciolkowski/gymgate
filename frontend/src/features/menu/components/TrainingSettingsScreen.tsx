import { useState } from "react";
import { Modal, ScreenHeader, Switch } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { GymPicker } from "@/features/gyms/GymPicker";
import { accountRequest, isRetryable } from "@/utils/account";
import { sendQueuedGym, useGyms } from "@/utils/gyms";
import { showRetryToast, showToast } from "@/utils/toast";
import { goalHistory, loadBodyGender, loadDeviceValue, saveDeviceValue, loadProgressionSettings, loadRestEnabled, loadRestSeconds, loadRestSound, loadRestVibration, loadWeightStep, loadWeightTracking, saveBodyGender, saveRestEnabled, saveRestSeconds, saveRestSound, saveRestVibration, saveWeightTracking, progressionSummary, saveProgressionSettings, saveWeightStep } from "@/utils/progressionStore";
import { progressionSettingDescription } from "@/utils/progression";
import { workoutsWord } from "@/utils/plural";
import { changeGoal, MAX_WEEKLY_GOAL } from "@/utils/weeklyStreak";
import { REST_DURATIONS } from "@/utils/restTimer";
import { PLATES_STORAGE_KEY } from "@/utils/plates";
import { RESERVE_STORAGE_KEY, WARM_UP_STORAGE_KEY } from "@/utils/timedSets";
import { WEIGHT_STEPS } from "@/utils/setStep";
import { BODY_GENDERS, bodyGenderLabel } from "@/utils/muscleLoad";
import { formatNumber } from "@/utils/numberFormat";
import { ChoiceModal } from "./ChoiceModal";
import { StatsUnitRow } from "./StatsUnitRow";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { SettingsRow, SettingsSection } from "./SettingsRow";
import { TypedGymsRow } from "./TypedGymsRow";
import { scaleIcon } from "@/features/bodyWeight";
import { parseBodyWeights } from "@/utils/bodyWeight";
import { canVibrate, vibrateEnd } from "@/utils/endSignal";
import type { SettingsPart } from "@/types/navigation";

const icon = (children: React.ReactNode, color = "currentColor") => (
  <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);
const trendIcon = (color?: string) => icon(<><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></>, color);

const TITLES: Record<SettingsPart, string> = { hints: "Podpowiedzi i przerwa", goal: "Cel i waga", gym: "Siłownia i jednostki" };

/** One of the three short screens of Ustawienia → "Trening" (ADR 139); device-level except the goal and gym (account). */
export function TrainingSettingsScreen({ part, onBack, onOpenBodyWeight }: { part: SettingsPart; onBack: () => void; onOpenBodyWeight: () => void }) {
  const [progression, setProgression] = useState(loadProgressionSettings);
  const [showProgression, setShowProgression] = useState(false);
  const [weightStep, setWeightStep] = useState(loadWeightStep);
  const [choice, setChoice] = useState<"goal" | "step" | "gym" | "body" | "rest" | null>(null);
  const [bodyGender, setBodyGender] = useState(loadBodyGender);
  const [restEnabled, setRestEnabled] = useState(loadRestEnabled);
  const [restSound, setRestSound] = useState(loadRestSound);
  const [restVibration, setRestVibration] = useState(loadRestVibration);
  const [restSeconds, setRestSeconds] = useState(loadRestSeconds);
  const [plates, setPlates] = useState(() => loadDeviceValue(PLATES_STORAGE_KEY) === "1");
  const [warmUp, setWarmUp] = useState(() => loadDeviceValue(WARM_UP_STORAGE_KEY) === "1");
  const [reserve, setReserve] = useState(() => loadDeviceValue(RESERVE_STORAGE_KEY) === "1");
  const { user, refreshUser } = useAuth();
  const goals = goalHistory(user?.weeklyGoals);
  const weeklyGoal = goals.at(-1)?.goal ?? 1;
  const defaultGym = useGyms().find((g) => g.id === user?.defaultGymId);
  const [weightTracking, setWeightTracking] = useState(() => loadWeightTracking(parseBodyWeights(user?.bodyWeights).length > 0));

  const saveOnAccount = async (change: object, failed: string) => {
    try {
      await accountRequest("/me", "PATCH", change);
      await refreshUser();
      setChoice(null);
    } catch (error) {
      const message = error instanceof Error ? error.message : failed;
      if (isRetryable(error)) showRetryToast(message, () => void saveOnAccount(change, failed));
      else showToast(message);
    }
  };

  const saveProgression = (change: Partial<typeof progression>) => {
    const next = { ...loadProgressionSettings(), ...change };
    saveProgressionSettings(next);
    setProgression(next);
  };

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title={TITLES[part]} label="Ustawienia" onBack={onBack} />
      <div className="flex flex-col gap-2.5">
        {part === "hints" && (
          <>
            <SettingsSection title="Podpowiedzi">
              <div data-tour="hints">
                <Switch
                  checked={progression.enabled}
                  onChange={(enabled) => saveProgression({ enabled })}
                  label="Podpowiedzi ciężaru"
                  description={progressionSettingDescription("enabled", progression)}
                  icon={trendIcon(progression.enabled ? "var(--gg-a1)" : "var(--gg-text-muted)")}
                />
              </div>
              {progression.enabled && (
                <SettingsRow icon={trendIcon()} label="Zasady podpowiedzi" desc={progressionSummary(progression)} onClick={() => setShowProgression(true)} />
              )}
              {progression.enabled && weightTracking && (
                <Switch
                  checked={progression.useBodyWeight}
                  onChange={(useBodyWeight) => saveProgression({ useBodyWeight })}
                  label="Doliczaj moją wagę"
                  description={progressionSettingDescription("useBodyWeight", progression)}
                  icon={<span style={{ color: progression.useBodyWeight ? "var(--gg-a1)" : "var(--gg-text-muted)" }}>{scaleIcon()}</span>}
                />
              )}
              <Switch
                checked={warmUp}
                onChange={(on) => {
                  saveDeviceValue(WARM_UP_STORAGE_KEY, on ? "1" : "0");
                  setWarmUp(on);
                }}
                label="Serie rozgrzewkowe"
                description="Oznaczasz je przy wpisywaniu wyniku. Nie liczą się do rekordów ani kilogramów."
                icon={icon(<path d="M12 2s-5 6-5 11a5 5 0 0010 0C17 8 12 2 12 2z"/>, warmUp ? "var(--gg-a1)" : "var(--gg-text-muted)")}
              />
              <Switch
                checked={reserve}
                onChange={(on) => {
                  saveDeviceValue(RESERVE_STORAGE_KEY, on ? "1" : "0");
                  setReserve(on);
                }}
                label="Zapas powtórzeń"
                description="Każda seria dostaje zapas 2 powtórzeń. Zmień go, gdy było inaczej, a podpowiedzi ciężaru będą trafniejsze."
                icon={icon(<><path d="M4 18a8 8 0 1116 0"/><path d="M12 18l4-5"/></>, reserve ? "var(--gg-a1)" : "var(--gg-text-muted)")}
              />
              <Switch
                checked={plates}
                onChange={(on) => {
                  saveDeviceValue(PLATES_STORAGE_KEY, on ? "1" : "0");
                  setPlates(on);
                }}
                label="Talerze na sztangę"
                description="Pokazuje, co założyć na każdą stronę"
                icon={icon(<><path d="M2 12h20"/><rect x="5" y="6" width="3" height="12" rx="1"/><rect x="16" y="6" width="3" height="12" rx="1"/></>, plates ? "var(--gg-a1)" : "var(--gg-text-muted)")}
              />
            </SettingsSection>
            <SettingsSection title="Przerwa">
              <div data-tour="rest">
                <Switch
                  checked={restEnabled}
                  onChange={(on) => {
                    saveRestEnabled(on);
                    setRestEnabled(on);
                  }}
                  label="Odliczanie przerwy"
                  description="Rusza samo po zapisaniu serii"
                  icon={icon(<><circle cx="12" cy="13" r="8"/><polyline points="12 9 12 13 14.5 14.5"/><line x1="9" y1="2" x2="15" y2="2"/></>, restEnabled ? "var(--gg-a1)" : "var(--gg-text-muted)")}
                />
              </div>
              {restEnabled && (
                <SettingsRow
                  icon={icon(<><circle cx="12" cy="13" r="8"/><polyline points="12 9 12 13 14.5 14.5"/></>)}
                  label="Czas przerwy"
                  desc={`${restSeconds} s`}
                  onClick={() => setChoice("rest")}
                />
              )}
            </SettingsSection>
            {/* Also for the timer set by hand in a workout and a timed set, which work with the rest off (#607). */}
            <SettingsSection title="Gdy czas się skończy">
              <Switch
                checked={restSound}
                onChange={(on) => {
                  saveRestSound(on);
                  setRestSound(on);
                }}
                label="Dźwięk na koniec"
                description="Po przerwie, timerze i serii na czas"
                icon={icon(<><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></>, restSound ? "var(--gg-a1)" : "var(--gg-text-muted)")}
              />
              {canVibrate() && (
                <Switch
                  checked={restVibration}
                  onChange={(on) => {
                    saveRestVibration(on);
                    setRestVibration(on);
                    if (on) vibrateEnd();
                  }}
                  label="Wibracja na koniec"
                  description="Telefon zawibruje, gdy czas minie"
                  icon={icon(<><rect x="8" y="3" width="8" height="18" rx="2"/><path d="M4.5 8v8M19.5 8v8"/></>, restVibration ? "var(--gg-a1)" : "var(--gg-text-muted)")}
                />
              )}
            </SettingsSection>
          </>
        )}
        {part === "goal" && (
          <SettingsSection>
            <SettingsRow
              icon={icon(<path d="M12 2s-5 6-5 11a5 5 0 0010 0C17 8 12 2 12 2z"/>)}
              label="Cel tygodniowy"
              desc={`${weeklyGoal} ${workoutsWord(weeklyGoal)} w tygodniu`}
              onClick={() => setChoice("goal")}
            />
            <Switch
              checked={weightTracking}
              onChange={(on) => {
                saveWeightTracking(on);
                setWeightTracking(on);
              }}
              label="Zapisywanie wagi"
              description="Kafelek z wagą na Starcie"
              icon={<span style={{ color: weightTracking ? "var(--gg-a1)" : "var(--gg-text-muted)" }}>{scaleIcon()}</span>}
            />
            {weightTracking && <SettingsRow icon={scaleIcon()} label="Twoja waga" desc="Wpisy i wykres" onClick={onOpenBodyWeight} />}
            <SettingsRow
              icon={icon(<><path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/></>)}
              label="Sylwetka na mapie mięśni"
              desc={bodyGenderLabel(bodyGender)}
              onClick={() => setChoice("body")}
            />
          </SettingsSection>
        )}
        {part === "gym" && (
          <SettingsSection>
            <SettingsRow
              icon={icon(<><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></>)}
              label="Domyślna siłownia"
              desc={defaultGym?.name ?? "Nie wybrano"}
              onClick={() => setChoice("gym")}
            />
            <TypedGymsRow />
            <SettingsRow
              icon={icon(<><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></>)}
              label="Przyciski − i +"
              desc={`Zmieniają ciężar o ${formatNumber(weightStep)} kg`}
              onClick={() => setChoice("step")}
            />
            <StatsUnitRow />
          </SettingsSection>
        )}
      </div>

      {showProgression && (
        <ProgressionSettingsModal
          initial={progression}
          onClose={() => setShowProgression(false)}
          onSave={(next) => {
            saveProgression(next);
            setShowProgression(false);
          }}
        />
      )}

      {choice === "goal" && (
        <ChoiceModal
          title="Cel tygodniowy"
          subtitle="Ile treningów w tygodniu. Działa od tego tygodnia."
          options={Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => ({ value: i + 1, label: String(i + 1) }))}
          value={weeklyGoal}
          onClose={() => setChoice(null)}
          onSave={(goal) => {
            void saveOnAccount({ weeklyGoals: changeGoal(goals, goal, new Date()) }, "Nie udało się zapisać celu");
          }}
        />
      )}

      {choice === "gym" && (
        <Modal isOpen onClose={() => setChoice(null)} title="Domyślna siłownia" subtitle="Dla nowych treningów">
          <GymPicker value={{ gymId: defaultGym?.id ?? null, gymName: defaultGym?.name ?? "" }} onPick={(g) => void sendQueuedGym(g.gymId).catch(() => {}).then(() => saveOnAccount({ defaultGymId: g.gymId }, "Nie udało się zapisać siłowni"))} />
        </Modal>
      )}

      {choice === "step" && (
        <ChoiceModal
          title="Przyciski − i +"
          subtitle="O ile zmieniają ciężar"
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

      {choice === "rest" && (
        <ChoiceModal
          title="Czas przerwy"
          subtitle="W trakcie zmienisz ją o 15 s"
          options={REST_DURATIONS.map((s) => ({ value: s, label: `${s} s` }))}
          value={restSeconds}
          onClose={() => setChoice(null)}
          onSave={(seconds) => {
            saveRestSeconds(seconds);
            setRestSeconds(seconds);
            setChoice(null);
          }}
        />
      )}

      {choice === "body" && (
        <ChoiceModal
          title="Sylwetka"
          subtitle="Na mapie mięśni"
          options={BODY_GENDERS}
          value={bodyGender}
          onClose={() => setChoice(null)}
          onSave={(gender) => {
            saveBodyGender(gender);
            setBodyGender(gender);
            setChoice(null);
          }}
        />
      )}
    </div>
  );
}
