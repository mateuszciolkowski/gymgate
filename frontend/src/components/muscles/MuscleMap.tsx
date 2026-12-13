import { useState, type ReactNode } from "react";
import { formatNumber } from "@/utils/numberFormat";
import { loadOpacity, muscleLoad, type MuscleLoad } from "@/utils/muscleLoad";
import type { WorkoutItem } from "@/types";
import { loadBodyGender } from "@/utils/progressionStore";
import { BODY } from "./bodyPaths";

interface MuscleMapProps {
  load: MuscleLoad;
  full?: number;
  hint?: string;
}

/** Front and back of the body with the trained parts tinted by their sets (`full` sets: full tint), and the sets per muscle group (#147). */
export function MuscleMap({ load, full, hint = "Serie na partię; poboczna liczy się jako pół serii." }: MuscleMapProps) {
  if (load.groups.length === 0) return null;
  const body = BODY[loadBodyGender()];
  return (
    <div data-testid="muscle-map">
      <div className="flex justify-center gap-6" aria-hidden="true">
        {(["front", "back"] as const).map((side) => (
          <svg key={side} viewBox={body[side].viewBox} height={220} width={110}>
            <path d={body[side].outline} fill="none" stroke="var(--gg-border-med)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            {body[side].parts.map((p) => {
              const opacity = loadOpacity(load.parts[p.slug] ?? 0, full);
              return (
                <g key={p.slug}>
                  <path d={p.d} fill="var(--gg-surface3)" />
                  {opacity > 0 && <path data-part={p.slug} d={p.d} fill="var(--gg-a1)" fillOpacity={opacity} />}
                </g>
              );
            })}
          </svg>
        ))}
      </div>
      <ul className="list-none m-0 p-0 mt-3 flex flex-wrap justify-center gap-1.5">
        {load.groups.map((g) => (
          <li key={g.value} className="text-label px-2 py-1 rounded-lg" style={{ background: "var(--gg-surface3)", color: "var(--gg-text-sub)" }}>
            {g.label} <strong className="num-tabular" style={{ color: "var(--gg-text)" }}>{formatNumber(g.sets)}</strong>
          </li>
        ))}
      </ul>
      <p className="m-0 mt-2 text-label text-center" style={{ color: "var(--gg-text-muted)" }}>
        {hint}
      </p>
    </div>
  );
}

/** A small "Partie mięśni" button that shows `children` (a body map) under it (#147); `wide` spans the screen (stats). */
export function MusclesToggle({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="mb-4">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={
          wide
            ? "w-full min-h-12 px-4 flex items-center gap-2 rounded-2xl text-[14px] font-semibold cursor-pointer"
            : "min-h-9 px-3 inline-flex items-center gap-1.5 rounded-full text-[12px] font-semibold cursor-pointer"
        }
        style={{
          background: wide ? "var(--gg-surface)" : "var(--gg-surface2)",
          border: "1px solid var(--gg-border)",
          color: wide ? "var(--gg-text)" : "var(--gg-text-sub)",
        }}
      >
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
        </svg>
        <span className={wide ? "flex-1 text-left" : undefined}>Partie mięśni</span>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? "rotate(180deg)" : undefined }}>
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>
      {open && (
        <div className="mt-2 rounded-2xl p-4" style={{ background: "var(--gg-surface)", border: "1px solid var(--gg-border)" }}>
          {children}
        </div>
      )}
    </div>
  );
}

/** The button with a map; nothing until a part is trained. */
export const MuscleMapToggle = (props: MuscleMapProps) =>
  props.load.groups.length === 0 ? null : <MusclesToggle><MuscleMap {...props} /></MusclesToggle>;

/** The toggle for a workout in progress or finished, counted from its items. */
export const WorkoutMuscleMap = ({ items }: { items: WorkoutItem[] }) => <MuscleMapToggle load={muscleLoad(items)} />;
