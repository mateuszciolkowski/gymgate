import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useTheme } from "@/theme";
import { getDefaultGym, getProfile, setDefaultGym, setWeeklyGoals } from "@/db/repositories";
import { GymPicker } from "@/features/gyms/GymPicker";
import { useBodyWeights } from "@/features/bodyWeight/bodyWeights";
import { useAction, useDbQuery } from "@/providers";
import { Icon, Modal, ScreenContainer, ScreenHeader, Switch } from "@/ui";
import { workoutsWord } from "@/domain/formatters";
import { changeGoal, MAX_WEEKLY_GOAL } from "@/domain/weeklyStreak";
import { REST_DURATIONS } from "@/domain/restTimer";
import { WEIGHT_STEPS } from "@/domain/setStep";
import { BODY_GENDERS, bodyGenderLabel } from "@/domain/muscleLoad";
import { formatNumber } from "@/domain/numberFormat";
import { progressionSettingDescription } from "@/domain/progression";
import { goalHistory, loadBodyGender, loadProgressionSettings, loadRestEnabled, loadRestSeconds, loadWeightStep, loadWeightTracking, saveBodyGender, saveRestEnabled, saveRestSeconds, saveWeightTracking, progressionSummary, saveProgressionSettings, saveWeightStep } from "./progressionStore";
import { ProgressionSettingsModal } from "./ProgressionSettingsModal";
import { ChoiceModal } from "./ChoiceModal";
import { UnitsSection } from "./UnitsSection";
import { Row, SettingsSection } from "./SettingsRow";

/** Settings → Trening (PWA TrainingSettingsScreen, ADR 053): suggestions and the rest timer, goals, the workout screen and body weight; device-level except the goal and gym (account). */
export function TrainingSettingsScreen() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const [progression, setProgression] = useState(loadProgressionSettings);
  const [progressionOpen, setProgressionOpen] = useState(false);
  const [weightStep, setWeightStep] = useState(loadWeightStep);
  const [choice, setChoice] = useState<"goal" | "step" | "gym" | "body" | "rest" | null>(null);
  const [bodyGender, setBodyGender] = useState(loadBodyGender);
  const [restEnabled, setRestEnabled] = useState(loadRestEnabled);
  const [restSeconds, setRestSeconds] = useState(loadRestSeconds);
  const act = useAction();
  const goals = goalHistory(useDbQuery(getProfile)?.weeklyGoals);
  const weeklyGoal = goals.at(-1)?.goal ?? 1;
  const defaultGym = useDbQuery(getDefaultGym);
  const hasLog = useBodyWeights().length > 0;
  const [weightTracking, setWeightTracking] = useState(() => loadWeightTracking(hasLog));
  const updateProgression = (change: Partial<typeof progression>) => {
    const next = { ...progression, ...change };
    saveProgressionSettings(next);
    setProgression(next);
  };

  return (
    <ScreenContainer>
      <ScreenHeader label="Ustawienia" title="Trening" onBack={() => router.back()} />
      <View style={styles.list}>
        <SettingsSection title="Podpowiedzi">
          <Switch
            testID="settings-suggestions"
            checked={progression.enabled}
            onChange={(enabled) => updateProgression({ enabled })}
            label="Sugestie progresu"
            description={progressionSettingDescription("enabled", progression).summary}
            example={progressionSettingDescription("enabled", progression).example}
            icon={<Icon name="stats" color={progression.enabled ? c.a1 : c.textMuted} />}
          />
          {progression.enabled ? (
            <Row testID="settings-progression" icon={<Icon name="stats" color={c.textSub} />} label="Ustawienia sugestii" desc={progressionSummary(progression)} onPress={() => setProgressionOpen(true)} />
          ) : null}
          {progression.enabled && weightTracking ? (
            <Switch
              testID="settings-suggestions-body-weight"
              checked={progression.useBodyWeight}
              onChange={(useBodyWeight) => updateProgression({ useBodyWeight })}
              label="Sugestie korzystają z wagi"
              description={progressionSettingDescription("useBodyWeight", progression).summary}
              example={progressionSettingDescription("useBodyWeight", progression).example}
              icon={<Icon name="scale" color={progression.useBodyWeight ? c.a1 : c.textMuted} />}
            />
          ) : null}
        </SettingsSection>

        <SettingsSection title="Przerwa">
          <Switch
            testID="settings-rest-timer"
            checked={restEnabled}
            onChange={(on) => {
              saveRestEnabled(on);
              setRestEnabled(on);
            }}
            label="Timer przerwy"
            description="Po zapisaniu serii sam odlicza przerwę, na końcu wibruje"
            icon={<Icon name="clock" color={restEnabled ? c.a1 : c.textMuted} />}
          />
          {restEnabled ? (
            <Row testID="settings-rest-seconds" icon={<Icon name="clock" color={c.textSub} />} label="Czas przerwy" desc={`${restSeconds} s, w trakcie zmienisz o ±15 s`} onPress={() => setChoice("rest")} />
          ) : null}
        </SettingsSection>

        <SettingsSection title="Cel i waga">
          <Row testID="settings-weekly-goal" icon={<Icon name="statFlame" color={c.textSub} />} label="Cel tygodniowy" desc={`${weeklyGoal} ${workoutsWord(weeklyGoal)} w tygodniu`} onPress={() => setChoice("goal")} />
          <Switch
            testID="settings-weight-tracking"
            checked={weightTracking}
            onChange={(on) => {
              saveWeightTracking(on);
              setWeightTracking(on);
            }}
            label="Śledzenie wagi"
            description={weightTracking ? "Kafel „Waga” stale na ekranie Treningi, waga liczy się w sugestiach" : "Bez kafla „Waga” i dziennika wagi"}
            icon={<Icon name="scale" color={weightTracking ? c.a1 : c.textMuted} />}
          />
          {weightTracking ? (
            <Row testID="settings-weight" icon={<Icon name="scale" color={c.textSub} />} label="Dziennik wagi" desc="Wpisy i wykres wagi ciała" onPress={() => router.push("/weight")} />
          ) : null}
        </SettingsSection>

        <UnitsSection />

        <SettingsSection title="Domyślne">
          <Row
            testID="settings-default-gym"
            icon={<Icon name="dumbbell" color={c.textSub} />}
            label="Siłownia domyślna"
            desc={defaultGym ? `${defaultGym.name}, nowy trening dostaje ją sam` : "Brak, nowy trening jest bez siłowni"}
            onPress={() => setChoice("gym")}
          />
          <Row testID="settings-weight-step" icon={<Icon name="dumbbell" color={c.textSub} />} label="Krok ciężaru" desc={`Przyciski −/+ przy serii: ${formatNumber(weightStep)} kg`} onPress={() => setChoice("step")} />
          <Row testID="settings-body-gender" icon={<Icon name="user" color={c.textSub} />} label="Sylwetka" desc={`Mapa partii mięśni: ${bodyGenderLabel(bodyGender)}`} onPress={() => setChoice("body")} />
        </SettingsSection>
      </View>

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
          subtitle="Ile treningów w tygodniu liczy się do serii. Zmiana działa od tego tygodnia, wcześniejsze zachowują swój cel."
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
        <Modal isOpen onClose={() => setChoice(null)} title="Siłownia domyślna" subtitle="Nowy trening dostaje ją sam">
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
      {choice === "rest" ? (
        <ChoiceModal
          title="Czas przerwy"
          subtitle="Jak długo trwa przerwa po zapisaniu serii. W trakcie odliczania zmienisz ją przyciskami −15 i +15."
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
          subtitle="Jaką sylwetkę pokazuje mapa partii mięśni"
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
