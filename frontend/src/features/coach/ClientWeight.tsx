import { useRef, useState } from "react";
import { Button, FormField, TextField } from "@/components/ui";
import { StatsProgressChart } from "@/features/stats/components/StatsProgressChart";
import { UndoToast } from "@/features/workouts/components/workout-detail/UndoToast";
import { useUndoableSetDelete } from "@/features/workouts/components/workout-detail/useUndoableSetDelete";
import { parseBodyWeightInput, type BodyWeight } from "@/utils/bodyWeight";
import { formatNumber } from "@/utils/numberFormat";
import { dayLabel, type SettingsChange } from "@/utils/personSettings";
import { localDayString } from "@/utils/workoutDates";

const SHOWN = 5;

/** A trainee's weight log in place (ADR 175): today's entry, or the one tapped below, in one field. */
export function ClientWeight({ log: stored, onChange }: { log: BodyWeight[]; onChange: (change: NonNullable<SettingsChange["bodyWeight"]>) => void }) {
  const today = localDayString(new Date());
  const [date, setDate] = useState(today);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  // As in the person's own log: gone at once, deleted when "Cofnij" goes away.
  const { pending, request, undo } = useUndoableSetDelete((day) => onChange({ date: day, kg: null }));
  const log = stored.filter((e) => e.date !== pending?.itemId);
  const pick = (day: string, kg: string) => {
    setDate(day);
    setText(kg);
    setError(null);
  };
  const newest = [...log].reverse();
  return (
    <div className="px-4 py-3.5 flex flex-col gap-3">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const kg = parseBodyWeightInput(text);
          if (kg === null) return setError("Podaj wagę od 20 do 400 kg (co 0,1 kg)");
          if (pending?.itemId === date) undo(); // or the late delete would take the new weight
          onChange({ date, kg });
          pick(today, "");
        }}
      >
        <FormField label={date === today ? "Waga dzisiaj, kg" : `Waga ${dayLabel(date)}, kg`} error={error} className="">
          <TextField ref={field} inputMode="decimal" autoComplete="off" aria-label="Waga w kg" value={text} onChange={(e) => pick(date, e.target.value)} className="num-tabular" />
        </FormField>
        <div className="flex gap-2.5 mt-2.5">
          {date !== today && <Button type="button" variant="secondary" size="sm" className="hit-44 flex-1" onClick={() => pick(today, "")}>Anuluj</Button>}
          <Button type="submit" variant="secondary" size="sm" className="hit-44 flex-1" disabled={!text.trim()}>Zapisz wagę</Button>
        </div>
      </form>
      {log.length > 0 && (
        <ul className="list-none m-0 p-0">
          {(all ? newest : newest.slice(0, SHOWN)).map((e) => (
            <li key={e.date} className="flex items-center gap-2">
              <button type="button" aria-label={`Popraw wpis ${dayLabel(e.date)}`} onClick={() => { pick(e.date, formatNumber(e.kg, 1)); field.current?.focus(); }} className="flex-1 min-h-11 text-left bg-transparent border-none p-0 cursor-pointer text-[14px] num-tabular" style={{ color: "var(--gg-text)" }}>
                {dayLabel(e.date)}: {formatNumber(e.kg, 1)} kg
              </button>
              <button type="button" onClick={() => request(e.date, null)} aria-label={`Usuń wpis ${dayLabel(e.date)}`} className="min-h-11 px-2 -mr-2 bg-transparent border-none cursor-pointer text-[13px] font-bold" style={{ color: "var(--gg-text-muted)" }}>
                Usuń
              </button>
            </li>
          ))}
        </ul>
      )}
      {!all && log.length > SHOWN && <Button variant="secondary" size="sm" className="hit-44" onClick={() => setAll(true)}>{`Pokaż wszystkie (${log.length})`}</Button>}
      {log.length > 1 && <StatsProgressChart label="Waga ciała" ySuffix=" kg" points={log.map((e) => ({ workoutId: e.date, workoutDate: `${e.date}T12:00:00`, value: e.kg }))} />}
      {pending && <UndoToast message="Usunięto wpis wagi" onUndo={undo} />}
    </div>
  );
}
