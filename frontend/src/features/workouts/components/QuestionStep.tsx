import type { ReactNode } from "react";
import { Button } from "@/components/ui";

interface QuestionStepProps {
  /** "Pytanie 2 z 4". */
  count: string;
  heading: ReactNode;
  hint?: string;
  options: readonly { value: string; label: string }[];
  value: string | undefined;
  onPick: (value: string) => void;
  onBack: () => void;
  /** Missing = the question must be answered. */
  onSkip?: () => void;
}

/** One question with one tap per answer, on the cards of a new user (ADR 100, 103). */
export function QuestionStep({ count, heading, hint, options, value, onPick, onBack, onSkip }: QuestionStepProps) {
  return (
    <>
      <div>
        <div className="text-label font-bold num-tabular" style={{ color: "var(--gg-text-sub)" }}>
          {count}
        </div>
        {heading}
        {hint && (
          <p className="text-[14px] m-0 mt-1" style={{ color: "var(--gg-text-sub)" }}>
            {hint}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            aria-pressed={value === o.value}
            onClick={() => onPick(o.value)}
            className="gg-list-row gg-look-row w-full min-h-[52px] px-4 py-2 rounded-xl text-left text-[15px] font-bold cursor-pointer transition-transform active:scale-[0.98]"
            style={{ color: "var(--gg-text)", ...(value === o.value && { borderColor: "var(--gg-text-muted)", background: "var(--gg-surface3)" }) }}
          >
            {o.label}
          </button>
        ))}
      </div>
      <div className="flex justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>
          Wstecz
        </Button>
        {onSkip && (
          <Button variant="ghost" onClick={onSkip}>
            Pomiń
          </Button>
        )}
      </div>
    </>
  );
}
