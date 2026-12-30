import { useState } from "react";
import { Button, FormField, Invite } from "@/components/ui";
import { HoldButton } from "@/features/workouts/components/workout-detail/StepField";
import { parseBodyWeightInput } from "@/utils/bodyWeight";
import { formatNumber } from "@/utils/numberFormat";

const STEP = 0.5;
const kgText = (kg: number) => formatNumber(kg, 1);

/** "Waga" without entries (ADR 141): the first one is made here, with − and + or typed. */
export function FirstWeight({ onSave }: { onSave: (kg: number) => void }) {
  const [text, setText] = useState("75");
  const [error, setError] = useState<string | null>(null);
  const step = (delta: number) => {
    // From the newest text: a hold fires the same function again and again.
    setText((now) => {
      const next = kgText((parseBodyWeightInput(now) ?? 75) + delta);
      return parseBodyWeightInput(next) === null ? now : next;
    });
    setError(null);
  };
  return (
    <form
      data-testid="first-weight"
      className="gg-card gg-look-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const kg = parseBodyWeightInput(text);
        if (kg === null) setError("Podaj wagę od 20 do 400 kg (co 0,1 kg)");
        else onSave(kg);
      }}
    >
      <Invite title="Ile dziś ważysz?" text="Drugi wpis pokaże już wykres zmian.">
        <FormField error={error} className="">
          <div className="flex items-center gap-2 rounded-2xl p-2" style={{ border: "1px solid var(--gg-border)" }}>
            <div className="flex w-14 shrink-0"><HoldButton label="Zmniejsz wagę o 0,5 kg" text="−" onFire={() => step(-STEP)} /></div>
            <label className="flex-1 min-w-0 flex items-baseline justify-center gap-1.5">
              <input
                inputMode="decimal"
                aria-label="Waga w kg"
                value={text}
                onFocus={(e) => e.currentTarget.select()}
                onChange={(e) => {
                  setText(e.target.value);
                  setError(null);
                }}
                className="gg-set-input min-w-0 p-0 text-right bg-transparent border-none rounded-lg font-barlow font-extrabold num-tabular"
                style={{ color: "var(--gg-text)", fontSize: 36, lineHeight: "52px", height: 52, width: `${Math.max(text.length, 2) + 0.3}ch` }}
              />
              <span className="text-[16px] font-medium" style={{ color: "var(--gg-text-muted)" }}>kg</span>
            </label>
            <div className="flex w-14 shrink-0"><HoldButton label="Zwiększ wagę o 0,5 kg" text="+" onFire={() => step(STEP)} /></div>
          </div>
        </FormField>
        <Button type="submit" size="lg" fullWidth>Zapisz wagę</Button>
      </Invite>
    </form>
  );
}
