import { formatNumber } from "@/utils/numberFormat";
import { loadOpacity, type MuscleLoad } from "@/utils/muscleLoad";
import { BODY } from "./bodyPaths";

/** Front and back of the body with the trained parts tinted by their sets, and the sets per muscle group (#147). */
export function MuscleMap({ load }: { load: MuscleLoad }) {
  if (load.groups.length === 0) return null;
  return (
    <div data-testid="muscle-map">
      <div className="flex justify-center gap-6" aria-hidden="true">
        {(["front", "back"] as const).map((side) => (
          <svg key={side} viewBox={BODY[side].viewBox} height={220} width={110}>
            <path d={BODY[side].outline} fill="none" stroke="var(--gg-border-med)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
            {BODY[side].parts.map((p) => {
              const opacity = loadOpacity(load.parts[p.slug] ?? 0);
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
        Serie na partię; poboczna liczy się jako pół serii.
      </p>
    </div>
  );
}
