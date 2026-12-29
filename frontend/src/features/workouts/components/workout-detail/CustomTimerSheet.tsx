import { useState, type FormEvent } from "react";
import { Button, FormField, Modal, TextField } from "@/components/ui";
import { formatRest, parseTimerInput, restRemaining, TIMER_PRESET_MINUTES } from "@/utils/restTimer";
import { useCountdownClock } from "./countdown";
import { startCustomTimer, stopCustomTimer, useCustomTimer } from "./customTimerStore";

interface CustomTimerSheetProps {
  isOpen: boolean;
  onClose: () => void;
  workoutId: string;
}

/** Sets the timer (#607): a tap on 1 to 4 min starts it at once, "Własny czas" asks for the time. */
export function CustomTimerSheet({ isOpen, onClose, workoutId }: CustomTimerSheetProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Timer" maxWidth="sm">
      <TimerChoice onClose={onClose} workoutId={workoutId} />
    </Modal>
  );
}

function TimerChoice({ onClose, workoutId }: Omit<CustomTimerSheetProps, "isOpen">) {
  const timer = useCustomTimer();
  const endAt = timer?.workoutId === workoutId ? timer.endAt : null;
  const now = useCountdownClock(endAt);
  const left = endAt === null ? 0 : restRemaining(endAt, now);
  const [own, setOwn] = useState(false);
  const [minutes, setMinutes] = useState("");
  const [seconds, setSeconds] = useState("");
  const [error, setError] = useState<string | null>(null);

  const start = (total: number) => {
    startCustomTimer(workoutId, total);
    onClose();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const total = parseTimerInput(minutes, seconds);
    if (total === null) setError("Wpisz czas od 1 sekundy do 60 minut");
    else start(total);
  };
  return (
    <div className="flex flex-col gap-4">
      {left > 0 && (
        <div className="flex items-center justify-between gap-3">
          <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
            Zostało <span className="ml-1 text-[20px] font-extrabold num-tabular" style={{ color: "var(--gg-text)" }}>{formatRest(left)}</span>
          </p>
          <Button variant="secondary" onClick={() => { stopCustomTimer(); onClose(); }}>
            Zatrzymaj
          </Button>
        </div>
      )}
      <div>
        {left > 0 && <p className="m-0 mb-2 text-[12px]" style={{ color: "var(--gg-text-sub)" }}>Zacznij od nowa</p>}
        <div className="grid grid-cols-4 gap-2">
          {TIMER_PRESET_MINUTES.map((m) => (
            <Button key={m} variant="secondary" size="lg" className="whitespace-nowrap" style={{ paddingLeft: 0, paddingRight: 0 }} onClick={() => start(m * 60)}>
              {m} min
            </Button>
          ))}
        </div>
      </div>
      {own ? (
        <form onSubmit={submit} noValidate>
          <div className="grid grid-cols-2 gap-2">
            <FormField label="Minuty" className="">
              <TextField autoFocus inputMode="numeric" autoComplete="off" maxLength={2} value={minutes} invalid={!!error} onChange={(e) => setMinutes(e.target.value)} />
            </FormField>
            <FormField label="Sekundy" className="">
              <TextField inputMode="numeric" autoComplete="off" maxLength={2} value={seconds} invalid={!!error} onChange={(e) => setSeconds(e.target.value)} />
            </FormField>
          </div>
          {error && <p role="alert" className="m-0 mt-1.5 text-[12px] font-medium" style={{ color: "var(--gg-error)" }}>{error}</p>}
          <Button type="submit" size="lg" fullWidth className="mt-4">
            Włącz timer
          </Button>
        </form>
      ) : (
        <Button variant="secondary" size="lg" fullWidth onClick={() => setOwn(true)}>
          Własny czas
        </Button>
      )}
    </div>
  );
}
