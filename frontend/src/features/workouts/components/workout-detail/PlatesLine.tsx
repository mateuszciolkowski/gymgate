import { useState } from "react";
import { ChoiceModal } from "@/features/menu/components/ChoiceModal";
import { formatNumber } from "@/utils/numberFormat";
import { barKey, barOf, BARS, platesPerSide, platesText } from "@/utils/plates";
import { loadDeviceValue, saveDeviceValue } from "@/utils/progressionStore";

/** What to put on the barbell for the offered weights, in kg (#588, ADR 153); a tap changes the bar of this exercise. */
export function PlatesLine({ exercise, weights }: { exercise: { id: string; name: string }; weights: number[] }) {
  const [bar, setBar] = useState(() => barOf(exercise.name, loadDeviceValue(barKey(exercise.id))));
  const [choosing, setChoosing] = useState(false);
  if (!weights.length) return null;
  const load = weights.length === 1 ? platesPerSide(weights[0]!, bar) : null;
  return (
    <>
      <button type="button" data-testid="plates" onClick={() => setChoosing(true)} className="w-full min-h-11 mt-1 py-1.5 border-0 bg-transparent cursor-pointer text-center">
        {load && load.plates.length > 0 && (
          <span aria-hidden="true" className="flex items-center justify-center gap-[3px] h-11 mb-1">
            <span className="h-[5px] w-20 rounded-full" style={{ background: "var(--gg-text-muted)" }} />
            {load.plates.map((p, i) => (
              <span key={i} className="w-2.5 rounded-[3px]" style={{ height: 14 + p * 1.5, background: "var(--gg-a1)" }} />
            ))}
            <span className="h-[5px] w-4 rounded-full" style={{ background: "var(--gg-text-muted)" }} />
          </span>
        )}
        {weights.map((w) => (
          <span key={w} className="block text-[13px] leading-5 font-semibold num-tabular" style={{ color: "var(--gg-text)" }}>
            {weights.length > 1 && <span style={{ color: "var(--gg-text-sub)" }}>{formatNumber(w)} kg · </span>}
            {platesText(w, bar)}
          </span>
        ))}
        <span className="block text-[12px] leading-[18px] num-tabular" style={{ color: "var(--gg-text-muted)" }}>
          Gryf {formatNumber(bar)} kg, <span className="underline">zmień</span>
        </span>
      </button>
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
    </>
  );
}
