import { Button } from "@/components/ui";
import { FIRST_STEP_TEXT, FIRST_STEPS, type FirstStep, type FirstStepId } from "@/utils/firstSteps";

interface FirstStepsCardProps {
  steps: FirstStep[];
  onSkip: (ids: readonly FirstStepId[]) => void;
}

/** "Pierwsze kroki" on Start (ADR 100): what to do now, with what is done ticked; one step or all of it can be skipped. */
export function FirstStepsCard({ steps, onSkip }: FirstStepsCardProps) {
  return (
    <section className="gg-card gg-look-card p-5 mb-6" data-testid="first-steps" aria-labelledby="first-steps-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="first-steps-title" className="font-barlow font-extrabold text-[16px] m-0" style={{ color: "var(--gg-text)" }}>
          Pierwsze kroki
        </h2>
        <Button variant="ghost" className="-mr-3 whitespace-nowrap" onClick={() => onSkip(FIRST_STEPS)}>
          Pomiń samouczek
        </Button>
      </div>
      <ol className="list-none m-0 p-0 flex flex-col">
        {steps.map(({ id, state }) => {
          const current = state === "current";
          return (
            <li key={id} data-state={state} aria-current={current ? "step" : undefined} className={`flex items-start gap-3 ${current ? "py-2.5" : "py-1.5"}`}>
              <span
                className="shrink-0 w-5 h-5 mt-px rounded-full flex items-center justify-center"
                style={{
                  background: state === "done" ? "var(--gg-surface3)" : "transparent",
                  border: `2px solid ${state === "done" ? "var(--gg-surface3)" : current ? "var(--gg-a1)" : "var(--gg-border-strong)"}`,
                  color: "var(--gg-text)",
                }}
              >
                {state === "done" && (
                  <svg className="gg-icon" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </span>
              <span className="flex-1 min-w-0">
                <span className={`block text-[14px] leading-[22px] ${current ? "font-bold" : ""}`} style={{ color: current ? "var(--gg-text)" : "var(--gg-text-muted)" }}>
                  {FIRST_STEP_TEXT[id].title}
                  {state === "done" && <span className="sr-only"> (zrobione)</span>}
                  {state === "skipped" && " (pominięte)"}
                </span>
                {current && (
                  <span className="block text-[13px] leading-5" style={{ color: "var(--gg-text-sub)" }}>
                    {FIRST_STEP_TEXT[id].hint}
                  </span>
                )}
              </span>
              {current && (
                <Button variant="ghost" className="shrink-0 -mr-3 -my-2" aria-label={`Pomiń krok: ${FIRST_STEP_TEXT[id].title}`} onClick={() => onSkip([id])}>
                  Pomiń
                </Button>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The current step's hint on the workout screen, where the user does it. */
export function FirstStepHint({ text, onSkip }: { text: string; onSkip: () => void }) {
  return (
    <div data-testid="first-step-hint" role="note" className="flex items-center gap-2 rounded-xl pl-4 pr-1 py-1 mb-3" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }}>
      <p className="flex-1 min-w-0 text-[14px] leading-5 m-0 py-1.5" style={{ color: "var(--gg-text)" }}>
        {text}
      </p>
      <Button variant="ghost" className="shrink-0" aria-label="Pomiń podpowiedź" onClick={onSkip}>
        Pomiń
      </Button>
    </div>
  );
}
