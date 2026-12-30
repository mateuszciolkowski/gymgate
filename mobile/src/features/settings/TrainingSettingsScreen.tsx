import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "@/theme";
import { getDefaultGym, getProfile, setDefaultGym, setWeeklyGoals } from "@/db/repositories";
import { GymPicker } from "@/features/gyms/GymPicker";
import { useBodyWeights } from "@/features/bodyWeight/bodyWeights";
import { useAction, useDbQuery } from "@/providers";
import { Icon, Modal, ScreenContainer, ScreenHeader, Switch, tourTarget } from "@/ui";
import { vibrateEnd } from "@/ui/haptics";
import { workoutsWord } from "@/domain/formatters";
import { changeGoal, MAX_WEEKLY_GOAL } from "@/domain/weeklyStreak";
import { REST_DURATIONS } from "@/domain/restTimer";
import { PLATES_STORAGE_KEY } from "@/domain/plates";
import { RESERVE_STORAGE_KEY, WARM_UP_STORAGE_KEY } from "@/domain/timedSets";
import { WEIGHT_STEPS } from "@/domain/setStep";
import { BODY_GENDERS, bodyGenderLabel } from "@/domain/muscleLoad";
import { formatNumber } from "@/domain/numberFormat";
import { progressionSettingDescription } from "@/domain/progression";
import { goalHistory, loadBodyGender, loadDeviceValue, saveDeviceValue, loadProgressionSettings, loadRestEnabled, loadRestSeconds, loadRestVibration, loadWeightStep, loadWeightTracking, saveBodyGender, saveRestEnabled, saveRestSeconds, saveRestVibration, saveWeightTracking, progressionSummary, saveProgressionSettings, saveWeightStep } from "./progressionStore";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { ChoiceModal } from "./ChoiceModal";
import { StatsUnitRow } from "./StatsUnitRow";
import { Row, SettingsSection } from "./SettingsRow";
import { TypedGymsRow } from "./TypedGymsRow";

/** The short screens of Ustawienia → "Trening" (ADR 139). */
export type SettingsPart = "hints" | "goal" | "gym";
const TITLES: Record<SettingsPart, string> = { hints: "Podpowiedzi i przerwa", goal: "Cel i waga", gym: "Siłownia i jednostki" };

/** One of them (PWA TrainingSettingsScreen); device-level except the goal and gym (account). */
export function TrainingSettingsScreen({ part }: { part: SettingsPart }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const [progression, setProgression] = useState(loadProgressionSettings);
  const [progressionOpen, setProgressionOpen] = useState(false);
  const [weightStep, setWeightStep] = useState(loadWeightStep);
  const [choice, setChoice] = useState<"goal" | "step" | "gym" | "body" | "rest" | null>(null);
  const [bodyGender, setBodyGender] = useState(loadBodyGender);
  const [restEnabled, setRestEnabled] = useState(loadRestEnabled);
  const [restVibration, setRestVibration] = useState(loadRestVibration);
  const [restSeconds, setRestSeconds] = useState(loadRestSeconds);
  const [plates, setPlates] = useState(() => loadDeviceValue(PLATES_STORAGE_KEY) === "1");
  const [warmUp, setWarmUp] = useState(() => loadDeviceValue(WARM_UP_STORAGE_KEY) === "1");
  const [reserve, setReserve] = useState(() => loadDeviceValue(RESERVE_STORAGE_KEY) === "1");
  const act = useAction();
  const goals = goalHistory(useDbQuery(getProfile)?.weeklyGoals);
  const weeklyGoal = goals.at(-1)?.goal ?? 1;
  const defaultGym = useDbQuery(getDefaultGym);
  const hasLog = useBodyWeights().length > 0;
  const [weightTracking, setWeightTracking] = useState(() => loadWeightTracking(hasLog));
  const updateProgression = (change: Partial<typeof progression>) => {
    const next = { ...loadProgressionSettings(), ...change };
    saveProgressionSettings(next);
    setProgression(next);
  };

  return (
    <ScreenContainer>
      <ScreenHeader label="Ustawienia" title={TITLES[part]} onBack={() => router.back()} />
      <View style={styles.list}>
        {part === "hints" ? (
          <>
            <SettingsSection title="Podpowiedzi">
              <View {...tourTarget("hints")}>
                <Switch
                  testID="settings-suggestions"
                  checked={progression.enabled}
                  onChange={(enabled) => updateProgression({ enabled })}
                  label="Podpowiedzi ciężaru"
                  description={progressionSettingDescription("enabled", progression)}
                  icon={<Icon name="stats" color={progression.enabled ? c.a1 : c.textMuted} />}
                />
              </View>
              {progression.enabled ? (
                <Row testID="settings-progression" icon={<Icon name="stats" color={c.textSub} />} label="Zasady podpowiedzi" desc={progressionSummary(progression)} onPress={() => setProgressionOpen(true)} />
              ) : null}
              {progression.enabled && weightTracking ? (
                <Switch
                  testID="settings-suggestions-body-weight"
                  checked={progression.useBodyWeight}
                  onChange={(useBodyWeight) => updateProgression({ useBodyWeight })}
                  label="Doliczaj moją wagę"
                  description={progressionSettingDescription("useBodyWeight", progression)}
                  icon={<Icon name="scale" color={progression.useBodyWeight ? c.a1 : c.textMuted} />}
                />
              ) : null}
              <Switch
                testID="settings-warm-up"
                checked={warmUp}
                onChange={(on) => {
                  saveDeviceValue(WARM_UP_STORAGE_KEY, on ? "1" : "0");
                  setWarmUp(on);
                }}
                label="Serie rozgrzewkowe"
                description="Oznaczasz je przy wpisywaniu wyniku. Nie liczą się do rekordów ani kilogramów."
                icon={<Icon name="statFlame" size={18} color={warmUp ? c.a1 : c.textMuted} />}
              />
              <Switch
                testID="settings-reserve"
                checked={reserve}
                onChange={(on) => {
                  saveDeviceValue(RESERVE_STORAGE_KEY, on ? "1" : "0");
                  setReserve(on);
                }}
                label="Zapas powtórzeń"
                description="Każda seria dostaje zapas 2 powtórzeń. Zmień go, gdy było inaczej, a podpowiedzi ciężaru będą trafniejsze."
                icon={<Icon name="stats" size={18} color={reserve ? c.a1 : c.textMuted} />}
              />
              <Switch
                testID="settings-plates"
                checked={plates}
                onChange={(on) => {
                  saveDeviceValue(PLATES_STORAGE_KEY, on ? "1" : "0");
                  setPlates(on);
                }}
                label="Talerze na sztangę"
                description="Pokazuje, co założyć na każdą stronę"
                icon={<Icon name="dumbbell" size={18} color={plates ? c.a1 : c.textMuted} />}
              />
            </SettingsSection>
            <SettingsSection title="Przerwa">
              <View {...tourTarget("rest")}>
                <Switch
                  testID="settings-rest-timer"
                  checked={restEnabled}
                  onChange={(on) => {
                    saveRestEnabled(on);
                    setRestEnabled(on);
                  }}
                  label="Odliczanie przerwy"
                  description="Rusza samo po zapisaniu serii"
                  icon={<Icon name="clock" color={restEnabled ? c.a1 : c.textMuted} />}
                />
              </View>
              {restEnabled ? (
                <Row testID="settings-rest-seconds" icon={<Icon name="clock" color={c.textSub} />} label="Czas przerwy" desc={`${restSeconds} s`} onPress={() => setChoice("rest")} />
              ) : null}
            </SettingsSection>
            {/* Also for the timer set by hand in a workout and a timed set, which work with the rest off (#607). */}
            <SettingsSection title="Gdy czas się skończy">
              <Switch
                testID="settings-rest-vibration"
                checked={restVibration}
                onChange={(on) => {
                  saveRestVibration(on);
                  setRestVibration(on);
                  if (on) vibrateEnd();
                }}
                label="Wibracja na koniec"
                description="Po przerwie, timerze i serii na czas"
                icon={<Icon name="clock" color={restVibration ? c.a1 : c.textMuted} />}
              />
            </SettingsSection>
          </>
        ) : null}
        {part === "goal" ? (
          <SettingsSection>
            <Row testID="settings-weekly-goal" icon={<Icon name="statFlame" color={c.textSub} />} label="Cel tygodniowy" desc={`${weeklyGoal} ${workoutsWord(weeklyGoal)} w tygodniu`} onPress={() => setChoice("goal")} />
            <Switch
              testID="settings-weight-tracking"
              checked={weightTracking}
              onChange={(on) => {
                saveWeightTracking(on);
                setWeightTracking(on);
              }}
              label="Zapisywanie wagi"
              description="Kafelek z wagą na Starcie"
              icon={<Icon name="scale" color={weightTracking ? c.a1 : c.textMuted} />}
            />
            {weightTracking ? (
              <Row testID="settings-weight" icon={<Icon name="scale" color={c.textSub} />} label="Twoja waga" desc="Wpisy i wykres" onPress={() => router.push("/weight")} />
            ) : null}
            <Row testID="settings-body-gender" icon={<Icon name="user" color={c.textSub} />} label="Sylwetka na mapie mięśni" desc={bodyGenderLabel(bodyGender)} onPress={() => setChoice("body")} />
          </SettingsSection>
        ) : null}
        {part === "gym" ? (
          <SettingsSection>
            <Row
              testID="settings-default-gym"
              icon={<Icon name="dumbbell" color={c.textSub} />}
              label="Domyślna siłownia"
              desc={defaultGym?.name ?? "Nie wybrano"}
              onPress={() => setChoice("gym")}
            />
            <TypedGymsRow />
            <Row testID="settings-weight-step" icon={<Icon name="dumbbell" color={c.textSub} />} label="Przyciski − i +" desc={`Zmieniają ciężar o ${formatNumber(weightStep)} kg`} onPress={() => setChoice("step")} />
            <StatsUnitRow />
          </SettingsSection>
        ) : null}
      </View>

      {progressionOpen ? (
        <ProgressionSettingsModal
          initial={progression}
          onClose={() => setProgressionOpen(false)}
          onSave={(next) => {
            const merged = { ...loadProgressionSettings(), ...next };
            saveProgressionSettings(merged);
            setProgression(merged);
            setProgressionOpen(false);
          }}
        />
      ) : null}
      {choice === "goal" ? (
        <ChoiceModal
          title="Cel tygodniowy"
          subtitle="Ile treningów w tygodniu. Działa od tego tygodnia."
          options={Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => ({ value: i + 1, label: String(i + 1) }))}
          value={weeklyGoal}
          testIDPrefix="weekly-goal"
          onClose={() => setChoice(null)}
          onSave={(goal) => {
            act((ctx) => setWeeklyGoals(ctx, changeGoal(goals, goal, new Date())));
            setChoice(null);
          }}
        />
      ) : null}
      {choice === "gym" ? (
        <Modal isOpen onClose={() => setChoice(null)} title="Domyślna siłownia" subtitle="Dla nowych treningów">
          <GymPicker
            value={{ gymId: defaultGym?.id ?? null, gymName: defaultGym?.name ?? "" }}
            onPick={(gym) => {
              act((ctx) => setDefaultGym(ctx, gym.gymId));
              setChoice(null);
            }}
          />
        </Modal>
      ) : null}
      {choice === "step" ? (
        <ChoiceModal
          title="Przyciski − i +"
          subtitle="O ile zmieniają ciężar"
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
      {choice === "rest" ? (
        <ChoiceModal
          title="Czas przerwy"
          subtitle="W trakcie zmienisz ją o 15 s"
          options={REST_DURATIONS.map((s) => ({ value: s, label: `${s} s` }))}
          value={restSeconds}
          testIDPrefix="rest-seconds"
          onClose={() => setChoice(null)}
          onSave={(seconds) => {
            saveRestSeconds(seconds);
            setRestSeconds(seconds);
            setChoice(null);
          }}
        />
      ) : null}
      {choice === "body" ? (
        <ChoiceModal
          title="Sylwetka"
          subtitle="Na mapie mięśni"
          options={BODY_GENDERS}
          value={bodyGender}
          testIDPrefix="body-gender"
          onClose={() => setChoice(null)}
          onSave={(gender) => {
            saveBodyGender(gender);
            setBodyGender(gender);
            setChoice(null);
          }}
        />
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({ list: { gap: 10 } });
