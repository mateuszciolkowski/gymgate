import { useEffect, useState } from "react";
import type { Workout } from "@/types";
import { Button, FormField, Modal, TextField } from "@/components/ui";
import { MAX_NOTE, parseTip, suggestionText, suggestsSet, waitingTips, type CoachTip, type CoachTips } from "@/utils/coachTip";
import { formatNumber } from "@/utils/numberFormat";
import { showToast } from "@/utils/toast";
import type { coachApi } from "./coachApi";
import { message } from "./coachText";
import { lastText, type TrainedExercise } from "./trainedExercises";

interface Props {
  clientId: string;
  api: Pick<typeof coachApi, "tips" | "saveTip">;
  exercise: TrainedExercise;
  workouts: Workout[];
}

const EMPTY = { weight: null, reps: null, note: null };

/**
 * What the coach suggests for the trainee's next workout with this exercise (ADR 177): one button, a short window, and once it is sent,
 * what is waiting in place of the button.
 */
export function ClientTip({ clientId, api, exercise, workouts }: Props) {
  const { id, name, bodyweight, timed } = exercise;
  const [tips, setTips] = useState<CoachTips | null>(null);
  const [open, setOpen] = useState(false);
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const { tips: load, saveTip } = api;

  useEffect(() => {
    let current = true;
    load(clientId).then(
      (fresh) => current && setTips(fresh),
      (e) => current && setError(message(e)),
    );
    return () => {
      current = false;
    };
  }, [load, clientId, attempt]);

  const waiting = tips ? waitingTips(tips, workouts)[id] : undefined;
  const start = { weight: waiting?.weight ? formatNumber(waiting.weight) : "", reps: waiting?.reps ? String(waiting.reps) : "", note: waiting?.note ?? "" };
  const show = () => {
    setWeight(start.weight);
    setReps(start.reps);
    setNote(start.note);
    setError("");
    setOpen(true);
  };
  const send = async (tip: Omit<CoachTip, "at">, done: string) => {
    setBusy(true);
    setError("");
    try {
      setTips(await saveTip(clientId, id, tip));
      setOpen(false);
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
    void send(tip, "Wysłano sugestię");
  };
  const empty = !weight.trim() && !reps.trim() && !note.trim();
  const dirty = weight !== start.weight || reps !== start.reps || note !== start.note;
  const last = lastText(workouts, exercise);
  const alert = error && <p role="alert" className="m-0 text-[12px] font-medium" style={{ color: "var(--gg-error)" }}>{error}</p>;

  if (!tips && error) {
    return (
      <div className="mb-4 flex flex-col gap-2">
        {alert}
        <Button type="button" variant="secondary" fullWidth onClick={() => { setError(""); setAttempt((n) => n + 1); }}>Spróbuj ponownie</Button>
      </div>
    );
  }
  return (
    <>
      {waiting ? (
        <button type="button" onClick={show} className="gg-card gg-look-card w-full text-left p-4 mb-4 flex items-start gap-3 cursor-pointer" data-testid="client-tip-waiting">
          <span className="min-w-0 flex-1 block">
            <span className="block text-[12px] font-bold" style={{ color: "var(--gg-text-muted)" }}>Sugestia na następny trening</span>
            {suggestsSet(waiting) && <span className="block mt-1 text-[16px] font-bold num-tabular" style={{ color: "var(--gg-text)" }}>{suggestionText(waiting, "kg")}</span>}
            {waiting.note && <span className="block mt-1 text-[14px] whitespace-pre-wrap break-words" style={{ color: "var(--gg-text-sub)" }}>{waiting.note}</span>}
          </span>
          <span className="shrink-0 text-[14px] font-bold" style={{ color: "var(--gg-a2)" }}>Zmień</span>
        </button>
      ) : (
        <Button type="button" fullWidth className="mb-4" disabled={!tips} onClick={show}>Dodaj sugestię podopiecznemu</Button>
      )}
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Sugestia" subtitle={name} dirty={dirty}>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {!timed && (
            <div>
              <div className="grid grid-cols-2 gap-2.5">
                <FormField label={bodyweight ? "Dołożony ciężar, kg" : "Ciężar, kg"} className="">
                  <TextField inputMode="decimal" autoComplete="off" value={weight} onChange={(e) => setWeight(e.target.value)} className="num-tabular" />
                </FormField>
                <FormField label="Powtórzenia" className="">
                  <TextField inputMode="numeric" autoComplete="off" value={reps} onChange={(e) => setReps(e.target.value)} className="num-tabular" />
                </FormField>
              </div>
              {last && <p className="m-0 mt-2 text-[12px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>Ostatnio {last}</p>}
            </div>
          )}
          <div>
            <label htmlFor="client-tip-note" className="block text-[12px] font-bold mb-2" style={{ color: "var(--gg-text-sub)" }}>{timed ? "Notatka" : "Notatka, jeśli chcesz"}</label>
            <textarea
              id="client-tip-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Np. super ci idzie, schodź niżej"
              rows={2}
              maxLength={MAX_NOTE}
              className="w-full p-3.5 rounded-xl text-[14px] outline-none transition-colors block"
              style={{ color: "var(--gg-text)", background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)", resize: "none", fontFamily: "inherit", boxSizing: "border-box" }}
            />
          </div>
          {alert}
          <div className="flex flex-col gap-2.5">
            <Button type="submit" fullWidth disabled={busy || empty || !dirty}>Wyślij</Button>
            {waiting && <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={() => void send(EMPTY, "Usunięto sugestię")}>Usuń sugestię</Button>}
          </div>
        </form>
      </Modal>
    </>
  );
}
