import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { BrandMark } from "@/components/icons/BrandMark";
import { LiftedRow } from "@/components/lifted/LiftedRow";
import { fmtDuration } from "@/utils/formatDuration";
import { liftedKg } from "@/utils/liftedKg";
import { foldSets } from "@/utils/sessionTimeline";
import { workSets } from "@/utils/timedSets";
import { fetchSharedWorkout, SHARED_PATH, type SharedWorkout } from "@/utils/workoutShare";

/** `/trening/<token>`: a finished workout for people without an account (#661, ADR 156). */
export function SharedWorkoutPage() {
  const [state, setState] = useState<SharedWorkout | string | null>(null);
  useEffect(() => {
    fetchSharedWorkout(window.location.pathname.slice(SHARED_PATH.length).replace(/\/+$/, ""))
      .then((w) => setState(w ?? "Ten link nie działa. Mógł zostać wyłączony."))
      .catch((e: Error) => setState(e.message));
  }, []);

  return (
    <div className="min-h-screen px-5 py-8" style={{ background: "var(--gg-bg)" }}>
      <main className="mx-auto w-full max-w-md flex flex-col gap-5">
        <div className="flex items-center gap-2.5 text-[17px] font-bold" style={{ color: "var(--gg-text)" }}>
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-[var(--gg-on-accent)] [&_svg]:h-5 [&_svg]:w-5" style={{ background: "var(--gg-btn-bg)" }}><BrandMark /></span>
          GymGate
        </div>
        {state === null && <p role="status" className="m-0 text-[15px]" style={{ color: "var(--gg-text-sub)" }}>Wczytywanie…</p>}
        {typeof state === "string" && <p role="alert" className="m-0 text-[16px]" style={{ color: "var(--gg-text)" }}>{state}</p>}
        {state !== null && typeof state !== "string" && <Workout workout={state} />}
        {state !== null && (
          <div className="flex flex-col gap-2">
            <Button fullWidth size="lg" onClick={() => window.location.assign("/")}>Trenuj z GymGate</Button>
            <p className="m-0 text-center text-[13px]" style={{ color: "var(--gg-text-sub)" }}>Zapisuj treningi i zobacz, jak rosną Twoje wyniki.</p>
          </div>
        )}
      </main>
    </div>
  );
}

function Workout({ workout: w }: { workout: SharedWorkout }) {
  const exercises = w.exercises.map((e) => ({ ...e, sets: workSets(e.sets) })).filter((e) => e.sets.length > 0);
  const day = new Date(`${w.date}T12:00:00`).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
  return (
    <>
      <header>
        <h1 className="m-0 text-balance font-barlow font-extrabold text-[28px] leading-tight break-words" style={{ color: "var(--gg-text)" }}>{w.firstName} ma trening za sobą</h1>
        <p className="m-0 mt-1.5 text-[15px] break-words" style={{ color: "var(--gg-text-sub)" }}>
          {[w.name, day, w.durationSeconds ? fmtDuration(w.durationSeconds) : null].filter(Boolean).join(" · ")}
        </p>
      </header>
      <ul className="m-0 list-none rounded-2xl px-4 py-0" style={{ background: "var(--gg-surface)" }}>
        {exercises.map((e, i) => (
          <li key={i} className="flex items-start justify-between gap-3 py-3.5" style={i > 0 ? { borderTop: "1px solid var(--gg-border)" } : undefined}>
            <div className="min-w-0">
              <div className="text-[15px] font-semibold break-words" style={{ color: "var(--gg-text)" }}>{e.name}</div>
              <div className="mt-0.5 text-[14px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
                {foldSets(e.sets.map((s) => ({ weight: s.weight, reps: s.repetitions, ...(s.durationSeconds ? { seconds: s.durationSeconds } : {}) })))}
              </div>
            </div>
            {e.record && <span className="gg-medal shrink-0 rounded-md px-1.5 py-0.5 text-label font-bold">Rekord</span>}
          </li>
        ))}
      </ul>
      <LiftedRow kg={liftedKg(exercises.map((e) => ({ exercise: { name: e.name }, sets: e.sets })))} />
    </>
  );
}
