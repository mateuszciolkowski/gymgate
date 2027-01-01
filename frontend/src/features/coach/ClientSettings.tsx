import { useState, type ReactNode } from "react";
import { Button, EmptyState, Switch } from "@/components/ui";
import { GymPicker } from "@/features/gyms/GymPicker";
import { SettingsSection } from "@/features/menu/components/SettingsRow";
import { hintSettingsOf } from "@/utils/hintSettings";
import { formatNumber } from "@/utils/numberFormat";
import { dayLabel, goalChange, type PersonSettings } from "@/utils/personSettings";
import { COMMON_RANGES, progressionSettingDescription, rangeLabel, type Pace, type RepRange } from "@/utils/progression";
import { REST_DURATIONS, parseRestSeconds } from "@/utils/restTimer";
import { parseWeightStep, WEIGHT_STEPS } from "@/utils/setStep";
import type { TrainingChange } from "@/utils/trainingSettings";
import { MAX_WEEKLY_GOAL } from "@/utils/weeklyStreak";
import { useGyms } from "@/utils/gyms";
import { ClientWeight } from "./ClientWeight";
import type { PersonApi } from "./coachApi";
import { WORDS, type Role } from "./coachText";
import type { TrainedExercise } from "./trainedExercises";
import { usePersonSettings } from "./usePersonSettings";

const muted = { color: "var(--gg-text-muted)" } as const;
const text = { color: "var(--gg-text)" } as const;

interface ChoiceProps<T> {
  label: string;
  desc?: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** A setting with a few values: they are all on the screen, so nothing opens. */
function Choice<T extends string | number | boolean>({ label, desc, options, value, onChange }: ChoiceProps<T>) {
  return (
    <div role="group" aria-label={label} className="px-4 py-3.5">
      <p className="m-0 text-[14px] font-bold leading-snug" style={text}>{label}</p>
      {desc && <p className="m-0 mt-0.5 text-[12px] leading-snug" style={muted}>{desc}</p>}
      <div className="gg-tabs gg-tabs-soft flex mt-2.5">
        {options.map((o) => (
          <button key={String(o.value)} type="button" aria-pressed={o.value === value} onClick={() => o.value !== value && onChange(o.value)} className="gg-tab flex-1 min-h-11 px-1 text-[14px] font-bold cursor-pointer transition-all whitespace-nowrap num-tabular">
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** More settings that open in place, under their row. */
function More({ label, desc, onOpen, children }: { label: string; desc: string; onOpen?: () => void; children: ReactNode }) {
  return (
    <details className="group" onToggle={onOpen}>
      <summary className="list-none [&::-webkit-details-marker]:hidden flex items-center justify-between gap-3 px-4 py-3.5 min-h-11 cursor-pointer">
        <span className="min-w-0">
          <span className="block text-[14px] font-bold leading-snug" style={text}>{label}</span>
          <span className="block mt-0.5 text-[12px] leading-snug" style={muted}>{desc}</span>
        </span>
        <svg className="gg-icon shrink-0 transition-transform group-open:rotate-180" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={muted}><polyline points="6 9 12 15 18 9" /></svg>
      </summary>
      <div className="gg-rows" style={{ borderTop: "1px solid var(--gg-border)" }}>{children}</div>
    </details>
  );
}

const PACES: { value: Pace; label: string }[] = [{ value: "sure", label: "Tylko pewne" }, { value: "often", label: "Częściej" }];
const KINDS = [
  { key: "addWeight", label: "Większy ciężar" },
  { key: "addReps", label: "Więcej powtórzeń" },
  { key: "extraSets", label: "Dodatkowa seria" },
  { key: "lighter", label: "Powrót i lżejszy start" },
] as const;
/** A value set elsewhere stays visible and selected. */
const withOwn = (choices: number[], own: number) => (choices.includes(own) ? choices : [...choices, own].sort((a, b) => a - b));
const numbers = (list: readonly number[], name: (n: number) => string = String) => list.map((value) => ({ value, label: name(value) }));

/** The rep range as a choice of labels: a range is an object, its label is unique. */
function RangeChoice({ desc, value, onChange }: { desc: string; value: RepRange | null; onChange: (range: RepRange | null) => void }) {
  const choices = COMMON_RANGES.some((r) => rangeLabel(r) === rangeLabel(value)) ? COMMON_RANGES : [...COMMON_RANGES, value];
  return <Choice label="Zakres powtórzeń" desc={desc} options={choices.map((r) => ({ value: rangeLabel(r), label: rangeLabel(r) }))} value={rangeLabel(value)} onChange={(label) => onChange(choices.find((r) => rangeLabel(r) === label) ?? null)} />;
}

/** The default gym; picking one closes the row, because `key` is the gym. */
function GymRow({ gym: { defaultGym, own }, onPick }: { gym: NonNullable<PersonSettings["gym"]>; onPick: (gymId: string | null) => void }) {
  const [opened, setOpened] = useState(false);
  const shared = useGyms();
  const name = defaultGym ? defaultGym.name || [...own, ...shared].find((g) => g.id === defaultGym.id)?.name || "" : "";
  return (
    <More label="Domyślna siłownia" desc={defaultGym ? name : "Nie wybrano"} onOpen={() => setOpened(true)}>
      {opened && (
        <div className="px-4 pt-2 pb-3.5">
          <GymPicker value={{ gymId: defaultGym?.id ?? null, gymName: name }} ownGyms={own} onPick={(g) => onPick(g.gymId)} />
        </div>
      )}
    </More>
  );
}

function NotLoaded({ error, onRetry }: { error: string; onRetry: () => void }) {
  if (!error) return <p className="m-0 text-[14px]" style={muted}>Wczytywanie…</p>;
  return (
    <div role="alert">
      <EmptyState title={error} />
      <Button variant="secondary" fullWidth onClick={onRetry}>Spróbuj ponownie</Button>
    </div>
  );
}

/** "Ustawienia" of one person (ADR 174): the same settings they have themselves, all in place, saved at once. */
export function ClientSettings({ clientId, api, role }: { clientId: string; api: PersonApi; role: Role }) {
  const { settings, error, change, retry } = usePersonSettings(api, clientId);
  if (!settings) return <NotLoaded error={error} onRetry={retry} />;
  const hints = hintSettingsOf(settings.hintSettings, null);
  const own = settings.trainingSettings ?? {};
  const goal = settings.weeklyGoals?.at(-1)?.goal ?? 1;
  const { gym, bodyWeights } = settings;
  const lastWeight = bodyWeights?.at(-1);
  const setHints = (hintSettings: Partial<typeof hints>) => change({ hintSettings: hintSettings as NonNullable<Parameters<typeof change>[0]["hintSettings"]> });
  const set = (trainingSettings: TrainingChange) => change({ trainingSettings });

  return (
    <div className="flex flex-col gap-2.5">
      <p className="m-0 text-[13px] leading-snug" style={{ color: "var(--gg-text-sub)" }}>{WORDS[role].settings}</p>
      {!settings.trainingSettings && !settings.hintSettings && (
        <p className="m-0 text-[13px] leading-snug" style={muted}>Ta osoba nic jeszcze nie zmieniała albo nie ma nowej wersji aplikacji. Widzisz ustawienia domyślne.</p>
      )}
      <SettingsSection title="Podpowiedzi">
        <Switch checked={hints.enabled} onChange={(enabled) => setHints({ enabled })} label="Podpowiedzi ciężaru" description="Kiedy dołożyć ciężar albo powtórzenia" />
        {hints.enabled && (
          <More label="Zasady podpowiedzi" desc={`Zakres powtórzeń: ${hints.commonRange ? rangeLabel(hints.commonRange) : "auto"}, serie: ${hints.defaultSets}`}>
            <Choice label="Kiedy podpowiadać" desc={progressionSettingDescription("pace", hints)} options={PACES} value={hints.pace} onChange={(pace) => setHints({ pace })} />
            {KINDS.map(({ key, label }) => (
              <Switch key={key} checked={hints[key]} onChange={(on) => setHints({ [key]: on })} label={label} description={progressionSettingDescription(key, hints)} />
            ))}
            <RangeChoice desc={progressionSettingDescription("commonRange", hints)} value={hints.commonRange} onChange={(commonRange) => setHints({ commonRange })} />
            <Choice label="Liczba serii" desc={progressionSettingDescription("defaultSets", hints)} options={numbers(withOwn([2, 3, 4, 5], hints.defaultSets))} value={hints.defaultSets} onChange={(defaultSets) => setHints({ defaultSets })} />
            <Switch checked={hints.useBodyWeight} onChange={(useBodyWeight) => setHints({ useBodyWeight })} label="Doliczanie wagi ciała" description={progressionSettingDescription("useBodyWeight", hints)} />
          </More>
        )}
      </SettingsSection>
      <SettingsSection title="W treningu">
        <Switch checked={own.reserve ?? false} onChange={(reserve) => set({ reserve })} label="Zapas powtórzeń" description="Ile powtórzeń zostało po serii" />
        <Switch checked={own.warmUp ?? false} onChange={(warmUp) => set({ warmUp })} label="Serie rozgrzewkowe" description="Nie liczą się do rekordów" />
        <Switch checked={own.plates ?? false} onChange={(plates) => set({ plates })} label="Talerze na sztangę" description="Co założyć na każdą stronę" />
        <Switch checked={own.restEnabled ?? false} onChange={(restEnabled) => set({ restEnabled })} label="Odliczanie przerwy" description="Rusza samo po zapisaniu serii" />
        {own.restEnabled && (
          <Choice label="Czas przerwy" options={numbers(REST_DURATIONS, (s) => `${s} s`)} value={own.restSeconds ?? parseRestSeconds(null)} onChange={(restSeconds) => set({ restSeconds })} />
        )}
      </SettingsSection>
      <SettingsSection title="Cel i jednostki">
        <Choice label="Cel tygodniowy" desc="Ile treningów w tygodniu, od tego tygodnia" options={numbers(Array.from({ length: MAX_WEEKLY_GOAL }, (_, i) => i + 1))} value={goal} onChange={(n) => change(goalChange(settings.weeklyGoals, n, new Date()))} />
        <Switch checked={own.weightTracking ?? false} onChange={(weightTracking) => set({ weightTracking })} label="Zapisywanie wagi" description={own.weightTracking === undefined ? "Ta osoba jeszcze tego nie ustawiła" : "Kafelek z wagą na Starcie"} />
        <Choice label="Przyciski − i +" desc="O ile zmieniają ciężar" options={numbers(WEIGHT_STEPS, (s) => `${formatNumber(s)} kg`)} value={own.weightStep ?? parseWeightStep(null)} onChange={(weightStep) => set({ weightStep })} />
        <Choice label="Jednostka w statystykach" options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }] as const} value={own.statsUnit ?? "kg"} onChange={(statsUnit) => set({ statsUnit })} />
      </SettingsSection>
      {(gym || bodyWeights) && (
        <SettingsSection title={bodyWeights ? "Waga i siłownia" : "Siłownia"}>
          {bodyWeights && (
            <More label="Waga" desc={lastWeight ? `${formatNumber(lastWeight.kg, 1)} kg, ${dayLabel(lastWeight.date)}` : "Brak wpisów"}>
              <ClientWeight log={bodyWeights} onChange={(bodyWeight) => change({ bodyWeight })} />
            </More>
          )}
          {gym && <GymRow key={gym.defaultGym?.id ?? "none"} gym={gym} onPick={(defaultGymId) => change({ defaultGymId })} />}
        </SettingsSection>
      )}
      {role === "coach" && !bodyWeights && (
        <p className="m-0 mt-1 text-[13px] leading-snug" style={muted}>Wagi i siłowni nie widzisz. Ta osoba może je udostępnić: Ustawienia, sekcja Trener.</p>
      )}
    </div>
  );
}

/** One exercise of that person: what they have under "Serie i powtórzenia". */
export function ExerciseSettings({ clientId, api, exercise: { id, timed: doneInTime } }: { clientId: string; api: PersonApi; exercise: TrainedExercise }) {
  const { settings, error, change, retry } = usePersonSettings(api, clientId);
  if (!settings) return <div className="p-4"><NotLoaded error={error} onRetry={retry} /></div>;
  const hints = hintSettingsOf(settings.hintSettings, null);
  const timed = settings.timedExercises?.[id] ?? doneInTime;
  const sets = hints.sets[id] ?? hints.defaultSets;
  return (
    <>
      <Choice label="Co zapisuje w serii" options={[{ value: false, label: "Powtórzenia" }, { value: true, label: "Czas" }]} value={timed} onChange={(on) => change({ exerciseTimed: { exerciseId: id, timed: on } })} />
      <Choice label="Liczba serii" desc={`Domyślnie: ${hints.defaultSets}`} options={numbers(withOwn([1, 2, 3, 4, 5, 6], sets))} value={sets} onChange={(n) => change({ hintSettings: { sets: { [id]: n === hints.defaultSets ? null : n } } })} />
      {!timed && (
        <RangeChoice desc={hints.commonRange ? `Auto to ${rangeLabel(hints.commonRange)}, jak w innych ćwiczeniach` : "Auto dobiera zakres do ćwiczenia"} value={hints.ranges[id] ?? null} onChange={(range) => change({ hintSettings: { ranges: { [id]: range } } })} />
      )}
      {!timed && hints.enabled && (
        <Switch checked={!hints.muted.includes(id)} onChange={(on) => change({ hintSettings: { muted: { [id]: !on } } })} label="Podpowiedzi przy tym ćwiczeniu" />
      )}
    </>
  );
}

/** Opened on demand, so looking at a record asks the server for nothing more. */
export function ExerciseSettingsCard(props: Parameters<typeof ExerciseSettings>[0]) {
  const [opened, setOpened] = useState(false);
  return (
    <div className="gg-card gg-look-card gg-rows mb-5">
      <More label="Ustawienia ćwiczenia" desc="Serie, powtórzenia i podpowiedzi" onOpen={() => setOpened(true)}>{opened && <ExerciseSettings {...props} />}</More>
    </div>
  );
}
