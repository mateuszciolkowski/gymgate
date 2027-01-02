import { useState, type FormEvent } from "react";
import { Button, Modal, Switch } from "@/components/ui";
import { isValidRepRange, MAX_REPS_SETTING, MAX_SETS_SETTING, type RepRange } from "@/utils/progression";
import { useFormDirty } from "@/hooks/useFormDirty";
import { setsWord } from "@/utils/plural";

interface RepRangeModalProps {
  initial: RepRange;
  /** Default of the exercise's kind; "Domyślny" goes back to it. */
  fallback: RepRange;
  /** Planned working sets of the exercise (#304) and the user's default for them. */
  initialSets: number;
  fallbackSets: number;
  /** Whether this exercise gets suggestions (ADR 114); null = they are off for every exercise, so nothing is asked here. */
  suggests: boolean | null;
  /** Measured in time (#591): no rep range and no suggestions then. */
  timed?: boolean;
  /** Said otherwise when the exercise is somebody else's (D-231). */
  measureLabel?: string;
  /** Called on "Zapisz" when the choice between time and repetitions changed. */
  onSetTimed: (timed: boolean) => void;
  /** null = use the default again (each one separately). */
  onSave: (range: RepRange | null, sets: number | null, suggests: boolean) => void;
  onClose: () => void;
}

const inputStyle = {
  background: "var(--gg-surface2)",
  border: "1px solid var(--gg-border-med)",
  color: "var(--gg-text)",
};

/** "Serie i powtórzenia" of one exercise (#137; app RepRangeModal): the assistant suggests within it. */
export function RepRangeModal({ initial, fallback, initialSets, fallbackSets, suggests, timed = false, measureLabel = "Co zapisujesz w serii", onSetTimed, onSave, onClose }: RepRangeModalProps) {
  const [repMin, setRepMin] = useState(String(initial.repMin));
  const [repMax, setRepMax] = useState(String(initial.repMax));
  const [sets, setSets] = useState(initialSets);
  const [on, setOn] = useState(suggests ?? true);
  const [inTime, setInTime] = useState(timed);
  const [error, setError] = useState<string | null>(null);
  const { isDirty } = useFormDirty({ repMin: String(initial.repMin), repMax: String(initial.repMax), sets: initialSets, on: suggests ?? true, inTime: timed }, { repMin, repMax, sets, on, inTime });

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    // A range that is not on the screen stays as it was.
    const next = inTime ? initial : { repMin: Number(repMin), repMax: Number(repMax) };
    if (!isValidRepRange(next)) {
      setError(`Podaj zakres od 1 do ${MAX_REPS_SETTING}, dolna granica nie większa niż górna`);
      return;
    }
    if (inTime !== timed) onSetTimed(inTime);
    onSave(next.repMin === fallback.repMin && next.repMax === fallback.repMax ? null : next, sets === fallbackSets ? null : sets, on);
  };

  const field = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex-1 flex flex-col gap-1.5 text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
      {label}
      <input
        type="number"
        min={1}
        max={MAX_REPS_SETTING}
        value={value}
        aria-invalid={!!error}
        onChange={(e) => {
          set(e.target.value);
          setError(null);
        }}
        className="w-full px-3 py-2 rounded-xl text-[16px] outline-none text-center"
        style={inputStyle}
      />
    </label>
  );

  return (
    <Modal
      isOpen
      onClose={onClose}
      dirty={isDirty}
      onSave={() => submit()}
      title={inTime ? "Serie i czas" : "Serie i powtórzenia"}
      subtitle={inTime ? undefined : "Według nich działają sugestie"}
      maxWidth="md"
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
            {measureLabel}
          </span>
          <div role="group" aria-label={measureLabel} className="gg-tabs flex">
            {([[false, "Powtórzenia"], [true, "Czas"]] as const).map(([value, label]) => (
              <button key={label} type="button" aria-pressed={inTime === value} onClick={() => setInTime(value)} className="gg-tab flex-1 min-h-11 px-2 text-[14px] font-bold cursor-pointer transition-all">
                {label}
              </button>
            ))}
          </div>
        </div>
        <p className="text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
          Domyślnie: {fallbackSets} {setsWord(fallbackSets)}{!inTime && ` × ${fallback.repMin}-${fallback.repMax} powt.`}
        </p>
        <div className="flex flex-col gap-1.5">
          <span className="text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
            Liczba serii
          </span>
          <div data-testid="rep-range-sets" className="flex items-center gap-3">
            <Button type="button" variant="secondary" aria-label="Mniej serii" disabled={sets <= 1} onClick={() => setSets(sets - 1)}>
              −
            </Button>
            <span className="flex-1 text-center text-[16px] font-bold num-tabular" style={{ color: "var(--gg-text)" }}>
              {sets} {setsWord(sets)}
            </span>
            <Button type="button" variant="secondary" aria-label="Więcej serii" disabled={sets >= MAX_SETS_SETTING} onClick={() => setSets(sets + 1)}>
              +
            </Button>
          </div>
        </div>
        {!inTime && (
          <div className="flex items-end gap-3">
            {field("Od (powt.)", repMin, setRepMin)}
            {field("Do (powt.)", repMax, setRepMax)}
          </div>
        )}
        {error && (
          <p role="alert" className="text-[13px]" style={{ color: "var(--gg-error)" }}>
            {error}
          </p>
        )}
        {suggests !== null && !inTime && <Switch checked={on} onChange={setOn} label="Podpowiedzi przy tym ćwiczeniu" />}
        <div className="flex gap-2.5">
          <Button type="button" variant="secondary" fullWidth onClick={() => onSave(null, null, true)}>
            Domyślny
          </Button>
          <Button type="submit" fullWidth disabled={!isDirty}>
            Zapisz
          </Button>
        </div>
      </form>
    </Modal>
  );
}
