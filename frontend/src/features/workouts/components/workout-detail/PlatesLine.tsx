import { useState } from "react";
import { ChoiceModal } from "@/features/menu/components/ChoiceModal";
import { formatNumber } from "@/utils/numberFormat";
import { BARBELL, barKey, barOf, BARS, drawnPlates, platesLabel, platesPerSide } from "@/utils/plates";
import { loadDeviceValue, saveDeviceValue } from "@/utils/progressionStore";

/** The barbell to load for the offered weights, in kg (#588, ADR 171); the bar is changed once for the exercise. */
export function PlatesLine({ exercise, weights }: { exercise: { id: string; name: string }; weights: number[] }) {
  const [bar, setBar] = useState(() => barOf(exercise.name, loadDeviceValue(barKey(exercise.id))));
  const [picked, setPicked] = useState<number | null>(null);
  const [choosing, setChoosing] = useState(false);
  if (!weights.length) return null;
  // After a set the buttons offer other weights; then the first one is shown again.
  const weight = weights.find((w) => w === picked) ?? weights[0]!;
  const { title, note } = platesLabel(weight, bar);
  return (
    <div data-testid="plates" className="mt-1 pt-2" style={{ borderTop: "1px solid var(--gg-border)" }}>
      {/* One short block: the workout must fit on a phone without scrolling. */}
      <div className="flex items-center justify-between gap-2 min-h-8">
        {weights.length > 1 ? (
          <div role="group" aria-label="Talerze dla ciężaru" className="flex gap-1">
            {weights.map((w) => (
              <button
                key={w}
                type="button"
                aria-pressed={w === weight}
                onClick={() => setPicked(w)}
                className="hit-44 min-h-8 px-2.5 rounded-lg border-0 text-[13px] font-semibold num-tabular cursor-pointer transition-colors"
                style={{ background: w === weight ? "var(--gg-surface3)" : "transparent", color: w === weight ? "var(--gg-text)" : "var(--gg-text-sub)" }}
              >
                {formatNumber(w)} kg
              </button>
            ))}
          </div>
        ) : (
          <span className="text-[13px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>Talerze</span>
        )}
        <button type="button" data-testid="plates-bar" onClick={() => setChoosing(true)} className="hit-44 min-h-8 p-0 border-0 bg-transparent cursor-pointer text-[13px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          Gryf {formatNumber(bar)} kg, <span className="underline underline-offset-2">zmień</span>
        </button>
      </div>
      <Barbell plates={platesPerSide(weight, bar)?.plates ?? []} />
      <p role="status" className="m-0 mt-1 text-center text-[13px] leading-6 num-tabular" style={{ color: "var(--gg-text-sub)" }}>
        <span className="text-[20px] font-extrabold" style={{ color: "var(--gg-text)" }}>{title}</span>
        {note && ` ${note}`}
      </p>
      {choosing && (
        <ChoiceModal
          title="Ile waży gryf?"
          subtitle={`W kilogramach, dla: ${exercise.name}`}
          options={BARS.map((b) => ({ value: b, label: formatNumber(b) }))}
          value={bar}
          onClose={() => setChoosing(false)}
          onSave={(next) => {
            saveDeviceValue(barKey(exercise.id), String(next));
            setBar(next);
            setChoosing(false);
          }}
        />
      )}
    </div>
  );
}

/** The whole barbell from the front, the same plates on both ends. */
function Barbell({ plates }: { plates: number[] }) {
  const drawn = drawnPlates(plates);
  const mid = BARBELL.height / 2;
  const end = BARBELL.width / 2;
  const out = drawn.length ? drawn.at(-1)!.x + drawn.at(-1)!.w + 2 : 0;
  return (
    <svg data-testid="barbell" viewBox={`0 0 ${BARBELL.width} ${BARBELL.height}`} className="block w-full h-14" aria-hidden="true">
      <g transform={`translate(${end} 0)`}>
        <rect x={-BARBELL.grip} y={mid - 3} width={BARBELL.grip * 2} height={6} fill="var(--gg-text-muted)" />
        {[-1, 1].map((s) => (
          <g key={s} transform={`scale(${s} 1)`}>
            <rect x={BARBELL.grip} y={mid - 5} width={end - BARBELL.grip - 2} height={10} rx={3} fill="var(--gg-surface3)" />
            <rect x={BARBELL.grip - 1} y={mid - 9} width={6} height={18} rx={2} fill="var(--gg-text-muted)" />
            {drawn.map((p, i) => (
              <g key={i}>
                <rect x={p.x} y={mid - p.h / 2} width={p.w} height={p.h} rx={Math.min(3.5, p.w / 2)} fill="var(--gg-a1)" />
                <rect x={p.x + p.w * 0.62} y={mid - p.h / 2 + 4} width={p.w * 0.2} height={p.h - 8} rx={1} fill="var(--gg-on-accent)" fillOpacity={0.22} />
              </g>
            ))}
            {out > 0 && <rect x={out} y={mid - 8} width={5} height={16} rx={2} fill="var(--gg-text-sub)" />}
          </g>
        ))}
      </g>
    </svg>
  );
}
