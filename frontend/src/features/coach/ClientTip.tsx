import { useEffect, useState } from "react";
import type { Workout } from "@/types";
import { Button, FormField, TextField } from "@/components/ui";
import { MAX_NOTE, parseTip, waitingTips, type CoachTip, type CoachTips } from "@/utils/coachTip";
import { formatNumber } from "@/utils/numberFormat";
import { showToast } from "@/utils/toast";
import type { coachApi } from "./coachApi";
import { message, shortDate } from "./coachText";
import type { TrainedExercise } from "./trainedExercises";

interface Props {
  clientId: string;
  api: Pick<typeof coachApi, "tips" | "saveTip">;
  exercise: TrainedExercise;
  workouts: Workout[];
}

const EMPTY = { weight: null, reps: null, note: null };

/** What the coach asks for at the trainee's next workout with this exercise (ADR 177): a set to do, own words, or both. */
export function ClientTip({ clientId, api, exercise: { id, bodyweight, timed }, workouts }: Props) {
  const [tips, setTips] = useState<CoachTips | null>(null);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const { tips: load, saveTip } = api;
  const fill = (tip: Omit<CoachTip, "at">) => {
    setWeight(tip.weight === null ? "" : formatNumber(tip.weight));
    setReps(tip.reps === null ? "" : String(tip.reps));
    setNote(tip.note ?? "");
  };

  useEffect(() => {
    let current = true;
    load(clientId).then(
      (fresh) => {
        if (!current) return;
        setTips(fresh);
        fill(waitingTips(fresh, workouts)[id] ?? EMPTY);
      },
      (e) => current && setError(message(e)),
    );
    return () => {
      current = false;
    };
  }, [load, clientId, id, workouts]);

  const sent = tips?.[id];
  const waiting = tips ? waitingTips(tips, workouts)[id] : undefined;
  const send = async (tip: Omit<CoachTip, "at">, done: string) => {
    setBusy(true);
    setError("");
    try {
      setTips(await saveTip(clientId, id, tip));
      fill(tip);
      showToast(done);
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  const submit = () => {
    const tip = parseTip(weight, reps, note);
    if (!tip) return setError("Podaj ciężar większy od 0 i całą liczbę powtórzeń");
    void send(tip, "Wysłano");
  };
  const empty = !weight.trim() && !reps.trim() && !note.trim();

  return (
    <form
      aria-label="Na następny trening"
      className="gg-card gg-look-card p-4 mb-3 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <div>
        <h3 className="m-0 text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>Na następny trening</h3>
        <p role="status" className="m-0 mt-0.5 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
          {waiting ? `Wysłano ${shortDate(waiting.at)}, czeka na trening z tym ćwiczeniem` : sent ? `Poprzednia wiadomość (${shortDate(sent.at)}) była już na treningu` : "Podopieczny zobaczy to raz, przy tym ćwiczeniu"}
        </p>
      </div>
      {!timed && (
        <div className="grid grid-cols-2 gap-2.5">
          <FormField label={bodyweight ? "Dołożony ciężar, kg" : "Ciężar, kg"} className="">
            <TextField inputMode="decimal" autoComplete="off" value={weight} onChange={(e) => setWeight(e.target.value)} className="num-tabular" />
          </FormField>
          <FormField label="Powtórzenia" className="">
            <TextField inputMode="numeric" autoComplete="off" value={reps} onChange={(e) => setReps(e.target.value)} className="num-tabular" />
          </FormField>
        </div>
      )}
      <div>
        <label htmlFor="client-tip-note" className="block text-[12px] font-bold mb-2" style={{ color: "var(--gg-text-sub)" }}>Uwaga</label>
        <textarea
          id="client-tip-note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Napisz, co chcesz przekazać"
          rows={3}
          maxLength={MAX_NOTE}
          className="w-full p-3.5 rounded-xl text-[14px] outline-none transition-colors block"
          style={{ color: "var(--gg-text)", background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", resize: "none", fontFamily: "inherit", boxSizing: "border-box" }}
        />
      </div>
      {error && <p role="alert" className="m-0 text-[12px] font-medium" style={{ color: "var(--gg-error)" }}>{error}</p>}
      <div className="flex gap-2.5">
        {waiting && <Button type="button" variant="secondary" size="sm" className="hit-44 flex-1" disabled={busy} onClick={() => void send(EMPTY, "Cofnięto")}>Cofnij wiadomość</Button>}
        <Button type="submit" size="sm" className="hit-44 flex-1" disabled={busy || !tips || empty}>{waiting ? "Wyślij zmianę" : "Wyślij"}</Button>
      </div>
    </form>
  );
}
