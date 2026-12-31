import { useState } from "react";
import { LiftedFact } from "@/components/lifted/LiftedFact";
import { FIRST_WORKOUTS, gainText, lastMonth, linePath, type DayCard as Card, type ProgressLine } from "@/utils/dayCard";
import { parseDay, localDayString } from "@/utils/workoutDates";
import { weightText, type WeightUnit } from "@/utils/weightUnit";

const label = "text-label font-bold";
const value = "font-barlow font-extrabold text-[28px] leading-tight num-tabular";
const quiet = "hit-44 min-h-9 p-0 border-0 bg-transparent cursor-pointer text-[13px] font-bold";
const box = "gg-card gg-look-card p-4 mb-5";
const [WIDTH, HEIGHT, PAD] = [320, 84, 6];

const day = (iso: string) => parseDay(localDayString(new Date(iso))).toLocaleDateString("pl-PL", { day: "numeric", month: "long" });

/** One growing exercise as a line, with a step to the next one. */
function Progress({ lines, now, unit, onOpenExercise }: { lines: ProgressLine[]; now: Date; unit: WeightUnit; onOpenExercise: (id: string) => void }) {
  const [at, setAt] = useState(0);
  const [short, setShort] = useState(false);
  const all = lines[at % lines.length]!;
  const month = lastMonth(all, now);
  const line = short && month ? month : all;
  const { path, end } = linePath(line, WIDTH, HEIGHT, PAD);
  const [first, last] = [line.points[0]!, line.points.at(-1)!];
  return (
    <section className={box} data-testid="day-card" aria-label="Twój postęp">
      <div className={label} style={{ color: "var(--gg-text-sub)" }}>{all.name}</div>
      <div className={value} style={{ color: "var(--gg-a2)" }}>{gainText(line, unit)}</div>
      <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>{line === all ? `od pierwszego treningu, ${day(first.date)}` : "w ostatnim miesiącu"}</p>
      <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} className="block w-full h-auto mt-2" aria-hidden="true">
        <path d={`${path}L${end.x} ${HEIGHT}L${PAD} ${HEIGHT}Z`} fill="var(--gg-a1)" opacity="0.14" />
        <path d={path} fill="none" stroke="var(--gg-a1)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={end.x} cy={end.y} r="5" fill="var(--gg-a1)" />
      </svg>
      <div className="flex justify-between text-[12px] num-tabular mt-1" style={{ color: "var(--gg-text-muted)" }}>
        <span>{weightText(first.kg, unit)}</span>
        <span className="font-bold" style={{ color: "var(--gg-text)" }}>{weightText(last.kg, unit)}</span>
      </div>
      {month && (
        <div role="group" aria-label="Okres" className="gg-tabs gg-tabs-quiet flex mt-3">
          {[false, true].map((s) => (
            <button key={String(s)} type="button" aria-pressed={short === s} onClick={() => setShort(s)} className="gg-tab flex-1 min-h-10 px-2 text-[13px] font-semibold cursor-pointer">
              {s ? "Ostatni miesiąc" : "Od początku"}
            </button>
          ))}
        </div>
      )}
      <div className="flex justify-between gap-3 mt-2" style={{ color: "var(--gg-a2)" }}>
        <button type="button" className={quiet} style={{ color: "inherit" }} onClick={() => onOpenExercise(all.exerciseId)}>Zobacz historię</button>
        {lines.length > 1 && <button type="button" className={quiet} style={{ color: "inherit" }} onClick={() => setAt(at + 1)}>Następne ćwiczenie</button>}
      </div>
    </section>
  );
}

/** The card of the day under today's workout (ADR 172): always one, picked by `dayCard`. */
export function DayCard({ card, now, unit, onOpenExercise, onOpenStats }: { card: Card; now: Date; unit: WeightUnit; onOpenExercise: (id: string) => void; onOpenStats: () => void }) {
  if (card.kind === "progress") return <Progress lines={card.lines} now={now} unit={unit} onOpenExercise={onOpenExercise} />;
  if (card.kind === "fact") return <LiftedFact fact={card.fact} unit={unit} />;
  if (card.kind === "first")
    return (
      <section className={box} data-testid="day-card">
        <h2 className="m-0 text-[17px] leading-6 font-bold" style={{ color: "var(--gg-text)" }}>Tu zobaczysz swój postęp</h2>
        <p className="m-0 mt-0.5 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Po trzech treningach, na razie {card.done} z {FIRST_WORKOUTS}</p>
        <div className="flex gap-1.5 mt-3" aria-hidden="true">
          {Array.from({ length: FIRST_WORKOUTS }, (_, i) => <span key={i} className="flex-1 h-2 rounded-full" style={{ background: i < card.done ? "var(--gg-a1)" : "var(--gg-surface3)" }} />)}
        </div>
      </section>
    );
  if (card.kind === "dip")
    // Stands out from the cards, but is not an error (ADR 088, 096).
    return (
      <section data-testid="dip-note" className="rounded-2xl px-4 py-3.5 mb-5" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-strong)", color: "var(--gg-text)" }}>
        <div className="text-[14px] font-bold">{card.title}</div>
        <div className="text-[13px] leading-5 mt-0.5">{card.detail}</div>
      </section>
    );
  const record = card.kind === "record";
  return (
    <button
      type="button"
      data-testid="day-card"
      onClick={() => (card.kind === "stat" ? onOpenStats() : onOpenExercise(card.exerciseId))}
      className={`${box} w-full text-left cursor-pointer transition-transform active:scale-[0.99]`}
      style={record ? { background: "var(--gg-medal-bg)", borderColor: "var(--gg-medal)" } : undefined}
    >
      <span className={`block ${label}`} style={{ color: record ? "var(--gg-medal)" : "var(--gg-text-sub)" }}>{card.label}</span>
      <span className={`block ${value}`} style={{ color: record ? "var(--gg-medal)" : "var(--gg-a2)" }}>{card.value}</span>
      <span className="block text-[13px] leading-5 num-tabular" style={{ color: record ? "var(--gg-text)" : "var(--gg-text-muted)" }}>{card.note}</span>
    </button>
  );
}
