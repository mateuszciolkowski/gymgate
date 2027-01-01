import { useCallback, useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { getGym } from "@/db/repositories";
import type { Db } from "@/db/types";
import { hintSettingsOf, type HintChange } from "@/domain/hintSettings";
import { formatNumber } from "@/domain/numberFormat";
import { dayLabel, goalChange, type PersonSettings } from "@/domain/personSettings";
import { COMMON_RANGES, progressionSettingDescription, rangeLabel, type RepRange } from "@/domain/progression";
import { parseRestSeconds, REST_DURATIONS } from "@/domain/restTimer";
import { parseWeightStep, WEIGHT_STEPS } from "@/domain/setStep";
import type { TrainingChange } from "@/domain/trainingSettings";
import { MAX_WEEKLY_GOAL } from "@/domain/weeklyStreak";
import { GymPicker } from "@/features/gyms/GymPicker";
import { SettingsSection } from "@/features/settings/SettingsRow";
import { useDbQuery } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Icon, Segments, Switch } from "@/ui";
import { ClientWeight } from "./ClientWeight";
import { LoadState, Note } from "./parts";
import type { TrainedExercise } from "./trainedExercises";
import { usePersonSettings } from "./usePersonSettings";

/** A line above, as between the rows of one card. */
const useLine = () => ({ borderTopWidth: StyleSheet.hairlineWidth, borderColor: useTheme().theme.colors.border });

function Title({ label, desc }: { label: string; desc?: string }) {
  const c = useTheme().theme.colors;
  return (
    <>
      <Text style={[styles.label, { color: c.text }]}>{label}</Text>
      {desc ? <Text style={[styles.desc, { color: c.textMuted }]}>{desc}</Text> : null}
    </>
  );
}

/** A setting with a few values: they are all on the screen, so nothing opens (PWA Choice). */
function Choice({ testID, label, desc, options, value, onChange }: { testID: string; label: string; desc?: string; options: readonly { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return (
    <View accessibilityLabel={label} style={[styles.choice, useLine()]}>
      <Title label={label} desc={desc} />
      <View style={styles.options}>
        <Segments quiet testID={testID} options={options} value={value} onChange={onChange} />
      </View>
    </View>
  );
}

/** More settings that open in place, under their row. */
function More({ testID, label, desc, children }: { testID: string; label: string; desc: string; children: ReactNode }) {
  const c = useTheme().theme.colors;
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={`${label}. ${desc}`} accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={[styles.more, useLine()]}>
        <View style={styles.flex}>
          <Title label={label} desc={desc} />
        </View>
        <View style={open && styles.up}>
          <Icon name="chevronDown" size={16} color={c.textMuted} />
        </View>
      </Pressable>
      {open ? children : null}
    </>
  );
}

const PACES = [{ id: "sure", label: "Tylko pewne" }, { id: "often", label: "Częściej" }] as const;
const KINDS = [
  { key: "addWeight", label: "Większy ciężar" },
  { key: "addReps", label: "Więcej powtórzeń" },
  { key: "extraSets", label: "Dodatkowa seria" },
  { key: "lighter", label: "Powrót i lżejszy start" },
] as const;
/** A value set elsewhere stays visible and selected. */
const withOwn = (choices: number[], own: number) => (choices.includes(own) ? choices : [...choices, own].sort((a, b) => a - b));
const numbers = (list: readonly number[], name: (n: number) => string = String) => list.map((n) => ({ id: String(n), label: name(n) }));

function RangeChoice({ testID, desc, value, onChange }: { testID: string; desc: string; value: RepRange | null; onChange: (range: RepRange | null) => void }) {
  const choices = COMMON_RANGES.some((r) => rangeLabel(r) === rangeLabel(value)) ? COMMON_RANGES : [...COMMON_RANGES, value];
  return <Choice testID={testID} label="Zakres powtórzeń" desc={desc} options={choices.map((r) => ({ id: rangeLabel(r), label: rangeLabel(r) }))} value={rangeLabel(value)} onChange={(id) => onChange(choices.find((r) => rangeLabel(r) === id) ?? null)} />;
}

/** The default gym; picking one closes the row, because `key` is the gym. */
function GymRow({ gym: { defaultGym, own }, onPick }: { gym: NonNullable<PersonSettings["gym"]>; onPick: (gymId: string | null) => void }) {
  const id = defaultGym?.id;
  const shared = useDbQuery(useCallback((db: Db) => (id ? getGym(db, id) : null), [id]));
  const name = defaultGym ? defaultGym.name || own.find((g) => g.id === id)?.name || shared?.name || "" : "";
  return (
    <More testID="client-gym" label="Domyślna siłownia" desc={defaultGym ? name : "Nie wybrano"}>
      <View style={styles.picker}>
        <GymPicker value={{ gymId: id ?? null, gymName: name }} ownGyms={own} onPick={(g) => onPick(g.gymId)} />
      </View>
    </More>
  );
}

/** "Ustawienia" of a trainee (ADR 174, PWA ClientSettings): the same settings they have themselves, all in place, saved at once. */
export function ClientSettings({ clientId }: { clientId: string }) {
  const { settings, error, change, retry } = usePersonSettings(clientId);
  if (!settings) return <LoadState error={error} onRetry={retry} />;
  const hints = hintSettingsOf(settings.hintSettings, null);
  const own = settings.trainingSettings ?? {};
  const goal = settings.weeklyGoals?.at(-1)?.goal ?? 1;
  const { gym, bodyWeights } = settings;
  const lastWeight = bodyWeights?.at(-1);
  const setHints = (hintSettings: HintChange) => change({ hintSettings });
  const set = (trainingSettings: TrainingChange) => change({ trainingSettings });

  return (
    <View style={styles.list}>
      <Note tone="textSub">Zmiany zapisują się od razu. Ta osoba zobaczy na Starcie, co się zmieniło, i może to cofnąć.</Note>
      {!settings.trainingSettings && !settings.hintSettings ? <Note>Ta osoba nic jeszcze nie zmieniała albo nie ma nowej wersji aplikacji. Widzisz ustawienia domyślne.</Note> : null}
      <SettingsSection title="Podpowiedzi">
        <Switch testID="client-hints" checked={hints.enabled} onChange={(enabled) => setHints({ enabled })} label="Podpowiedzi ciężaru" description="Kiedy dołożyć ciężar albo powtórzenia" />
        {hints.enabled ? (
          <More testID="client-rules" label="Zasady podpowiedzi" desc={`Zakres powtórzeń: ${hints.commonRange ? rangeLabel(hints.commonRange) : "auto"}, serie: ${hints.defaultSets}`}>
            <Choice testID="client-pace" label="Kiedy podpowiadać" desc={progressionSettingDescription("pace", hints)} options={PACES} value={hints.pace} onChange={(id) => setHints({ pace: id === "often" ? "often" : "sure" })} />
            {KINDS.map(({ key, label }) => (
              <Switch key={key} testID={`client-${key}`} checked={hints[key]} onChange={(on) => setHints({ [key]: on })} label={label} description={progressionSettingDescription(key, hints)} />
            ))}
            <RangeChoice testID="client-common-range" desc={progressionSettingDescription("commonRange", hints)} value={hints.commonRange} onChange={(commonRange) => setHints({ commonRange })} />
            <Choice testID="client-sets" label="Liczba serii" desc={progressionSettingDescription("defaultSets", hints)} options={numbers(withOwn([2, 3, 4, 5], hints.defaultSets))} value={String(hints.defaultSets)} onChange={(n) => setHints({ defaultSets: Number(n) })} />
            <Switch testID="client-use-body-weight" checked={hints.useBodyWeight} onChange={(useBodyWeight) => setHints({ useBodyWeight })} label="Doliczanie wagi ciała" description={progressionSettingDescription("useBodyWeight", hints)} />
          </More>
        ) : null}
      </SettingsSection>
      <SettingsSection title="W treningu">
        <Switch testID="client-reserve" checked={own.reserve ?? false} onChange={(reserve) => set({ reserve })} label="Zapas powtórzeń" description="Ile powtórzeń zostało po serii" />
        <Switch testID="client-warm-up" checked={own.warmUp ?? false} onChange={(warmUp) => set({ warmUp })} label="Serie rozgrzewkowe" description="Nie liczą się do rekordów" />
        <Switch testID="client-plates" checked={own.plates ?? false} onChange={(plates) => set({ plates })} label="Talerze na sztangę" description="Co założyć na każdą stronę" />
        <Switch testID="client-rest" checked={own.restEnabled ?? false} onChange={(restEnabled) => set({ restEnabled })} label="Odliczanie przerwy" description="Rusza samo po zapisaniu serii" />
        {own.restEnabled ? (
          <Choice testID="client-rest-seconds" label="Czas przerwy" options={numbers(REST_DURATIONS, (s) => `${s} s`)} value={String(own.restSeconds ?? parseRestSeconds(null))} onChange={(s) => set({ restSeconds: Number(s) })} />
        ) : null}
      </SettingsSection>
      <SettingsSection title="Cel i jednostki">
        <Choice testID="client-goal" label="Cel tygodniowy" desc="Ile treningów w tygodniu, od tego tygodnia" options={numbers(Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => i + 1))} value={String(goal)} onChange={(n) => change(goalChange(settings.weeklyGoals, Number(n), new Date()))} />
        <Switch testID="client-weight-tracking" checked={own.weightTracking ?? false} onChange={(weightTracking) => set({ weightTracking })} label="Zapisywanie wagi" description={own.weightTracking === undefined ? "Ta osoba jeszcze tego nie ustawiła" : "Kafelek z wagą na Starcie"} />
        <Choice testID="client-step" label="Przyciski − i +" desc="O ile zmieniają ciężar" options={numbers(WEIGHT_STEPS, (s) => `${formatNumber(s)} kg`)} value={String(own.weightStep ?? parseWeightStep(null))} onChange={(s) => set({ weightStep: Number(s) })} />
        <Choice testID="client-unit" label="Jednostka w statystykach" options={[{ id: "kg", label: "kg" }, { id: "lb", label: "lb" }]} value={own.statsUnit ?? "kg"} onChange={(id) => set({ statsUnit: id === "lb" ? "lb" : "kg" })} />
      </SettingsSection>
      {gym && bodyWeights ? (
        <SettingsSection title="Waga i siłownia">
          <More testID="client-weight" label="Waga" desc={lastWeight ? `${formatNumber(lastWeight.kg, 1)} kg, ${dayLabel(lastWeight.date)}` : "Brak wpisów"}>
            <ClientWeight log={bodyWeights} onChange={(bodyWeight) => change({ bodyWeight })} />
          </More>
          <GymRow key={gym.defaultGym?.id ?? "none"} gym={gym} onPick={(defaultGymId) => change({ defaultGymId })} />
        </SettingsSection>
      ) : (
        <Note>Wagi i siłowni nie widzisz. Ta osoba może je udostępnić: Ustawienia, sekcja Trener.</Note>
      )}
    </View>
  );
}

function ExerciseSettings({ clientId, exercise: { id, timed: doneInTime } }: { clientId: string; exercise: TrainedExercise }) {
  const { settings, error, change, retry } = usePersonSettings(clientId);
  if (!settings) return <View style={styles.choice}><LoadState error={error} onRetry={retry} /></View>;
  const hints = hintSettingsOf(settings.hintSettings, null);
  const timed = settings.timedExercises?.[id] ?? doneInTime;
  const sets = hints.sets[id] ?? hints.defaultSets;
  return (
    <>
      <Choice testID="client-measure" label="Co zapisuje w serii" options={[{ id: "reps", label: "Powtórzenia" }, { id: "time", label: "Czas" }]} value={timed ? "time" : "reps"} onChange={(m) => change({ exerciseTimed: { exerciseId: id, timed: m === "time" } })} />
      <Choice testID="client-exercise-sets" label="Liczba serii" desc={`Domyślnie: ${hints.defaultSets}`} options={numbers(withOwn([1, 2, 3, 4, 5, 6], sets))} value={String(sets)} onChange={(n) => change({ hintSettings: { sets: { [id]: Number(n) === hints.defaultSets ? null : Number(n) } } })} />
      {timed ? null : (
        <RangeChoice testID="client-exercise-range" desc={hints.commonRange ? `Auto to ${rangeLabel(hints.commonRange)}, jak w innych ćwiczeniach` : "Auto dobiera zakres do ćwiczenia"} value={hints.ranges[id] ?? null} onChange={(range) => change({ hintSettings: { ranges: { [id]: range } } })} />
      )}
      {!timed && hints.enabled ? (
        <Switch testID="client-exercise-hints" checked={!hints.muted.includes(id)} onChange={(on) => change({ hintSettings: { muted: { [id]: !on } } })} label="Podpowiedzi przy tym ćwiczeniu" />
      ) : null}
    </>
  );
}

/** One exercise of that person, read when it opens: what they have under "Serie i powtórzenia". */
export function ExerciseSettingsCard(props: Parameters<typeof ExerciseSettings>[0]) {
  return (
    <View style={styles.card}>
      <SettingsSection>
        <More testID="client-exercise-settings" label="Ustawienia ćwiczenia" desc="Serie, powtórzenia i podpowiedzi">
          <ExerciseSettings {...props} />
        </More>
      </SettingsSection>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  list: { gap: 10 },
  card: { marginBottom: 20 },
  choice: { paddingHorizontal: 16, paddingVertical: 14 },
  options: { marginTop: 10 },
  picker: { paddingHorizontal: 16, paddingBottom: 14 },
  more: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingHorizontal: 16, paddingVertical: 12 },
  up: { transform: [{ rotate: "180deg" }] },
  label: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  desc: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 16.5, marginTop: 2 },
});
