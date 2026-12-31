import { useState } from "react";
import { ChoiceModal } from "@/features/menu/components/ChoiceModal";
import { formatNumber } from "@/utils/numberFormat";
import { BARS, platesPerSide, platesText, plateStack } from "@/utils/plates";

/** One end of the barbell with the plates to put on it, inside the button of that weight (ADR 171). */
export function Plates({ weight, bar }: { weight: number; bar: number }) {
  const load = platesPerSide(weight, bar);
  const drawn = !!load?.plates.length;
  return (
    <span data-testid="plates-drawing" className="mt-1.5 flex flex-col items-center gap-0.5">
      <span className="sr-only">{platesText(weight, bar)}</span>
      {drawn && (
        <span aria-hidden="true" className="flex items-center h-10">
          <span className="w-3 h-[5px] rounded-l-full" style={{ background: "var(--gg-text-muted)" }} />
          {plateStack(load.plates).map((label, i) => (
            <span
              key={i}
              className="mr-0.5 min-w-[22px] px-1 rounded-[5px] flex items-center justify-center text-[12px] leading-none font-bold num-tabular"
              style={{ height: plateHeight(label), background: "var(--gg-surface3)", border: "1px solid var(--gg-a1)", color: "var(--gg-text)" }}
            >
              {label.replaceAll(" ", "")}
            </span>
          ))}
          <span className="w-2 h-[5px] rounded-r-full" style={{ background: "var(--gg-text-muted)" }} />
        </span>
      )}
      {(!drawn || load.left > 0) && (
        <span aria-hidden="true" className="text-[12px] leading-4 num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          {!load ? "Gryf waży więcej" : load.left > 0 ? `${drawn ? "" : "Sam gryf, "}brakuje ${formatNumber(load.left * 2)} kg` : "Sam gryf"}
        </span>
      )}
    </span>
  );
}

/** Heavier is taller, and the smallest still holds its number. */
const plateHeight = (label: string) => 20 + Number(label.split(" ").at(-1)!.replace(",", "."));

/** Under the buttons: what the drawings mean and the bar they count with; a tap changes the bar of this exercise (ADR 153). */
export function PlatesLine({ exerciseName, bar, onBar }: { exerciseName: string; bar: number; onBar: (bar: number) => void }) {
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <button type="button" data-testid="plates" onClick={() => setChoosing(true)} className="w-full min-h-11 border-0 bg-transparent cursor-pointer text-center text-[13px] leading-[18px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>
        Talerze na jedną stronę. Gryf {formatNumber(bar)} kg, <span className="underline underline-offset-2">zmień</span>
      </button>
      {choosing && (
        <ChoiceModal
          title="Ile waży gryf?"
          subtitle={`W kilogramach, dla: ${exerciseName}`}
          options={BARS.map((b) => ({ value: b, label: formatNumber(b) }))}
          value={bar}
          onClose={() => setChoosing(false)}
          onSave={(next) => {
            onBar(next);
            setChoosing(false);
          }}
        />
      )}
    </>
  );
}
