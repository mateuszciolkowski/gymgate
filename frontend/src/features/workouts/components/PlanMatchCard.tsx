import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import type { WorkoutPlan } from "@/types";
import { dayTitle } from "@/utils/planDays";
import { aboutPlan, offeredPlans, PLAN_QUESTIONS, planQuestions, type PlanAnswers } from "@/utils/planMatch";

interface PlanMatchCardProps {
  plans: WorkoutPlan[];
  /** Saves the whole plan as the user's own and makes it active; gets the plan's first day. */
  onChoose: (firstDay: WorkoutPlan) => void;
  busy?: boolean;
  onOpenPlans: () => void;
  onEmptyWorkout: () => void;
}

/** Start without an own plan (ADR 100): a few questions, one tap each, then the built-in plan that fits and a second one. */
export function PlanMatchCard({ plans, onChoose, busy = false, onOpenPlans, onEmptyWorkout }: PlanMatchCardProps) {
  const [answers, setAnswers] = useState<PlanAnswers>({});
  /** -1 = the invitation, then the questions, then the proposal. */
  const [step, setStep] = useState(-1);
  const [second, setSecond] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    // A new question replaces the one with the focus, so a screen reader is taken to it.
    if (moved.current) heading.current?.focus();
  }, [step]);

  const go = (to: number) => {
    moved.current = true;
    setSecond(false);
    setStep(to);
  };
  const questions = planQuestions(answers);
  const question = step >= 0 ? questions[step] : undefined;
  const available = plans.some((p) => p.creatorUserId === null && p.programName && aboutPlan(p.programName));

  const title = (text: string) => (
    <h2 ref={heading} tabIndex={-1} className="font-barlow font-extrabold text-[20px] leading-tight m-0 outline-none" style={{ color: "var(--gg-text)" }}>
      {text}
    </h2>
  );
  const quietActions = (
    <div className="flex flex-wrap gap-2">
      {available && (
        <Button variant="ghost" className="flex-1 whitespace-nowrap" onClick={onOpenPlans}>
          Gotowe plany
        </Button>
      )}
      <Button variant="ghost" className="flex-1 whitespace-nowrap" onClick={onEmptyWorkout}>
        Pusty trening
      </Button>
    </div>
  );

  let content;
  if (step < 0) {
    content = (
      <>
        <div>
          {title("Nie masz jeszcze planu")}
          <p className="text-[14px] m-0 mt-1" style={{ color: "var(--gg-text-sub)" }}>
            {available ? "Odpowiedz na kilka krótkich pytań, a dopasujemy plan do Ciebie." : "Gotowe plany pobiorą się po połączeniu z internetem. Możesz zacząć od pustego treningu."}
          </p>
        </div>
        {available && (
          <Button data-tour="plan" size="lg" fullWidth onClick={() => go(0)}>
            Dobierz plan
          </Button>
        )}
        {quietActions}
      </>
    );
  } else if (question) {
    const { title: text, options } = PLAN_QUESTIONS[question];
    content = (
      <>
        {title(text)}
        <div className="flex flex-col gap-2">
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={answers[question] === o.value}
              onClick={() => {
                setAnswers({ ...answers, [question]: o.value });
                go(step + 1);
              }}
              className="gg-list-row gg-look-row w-full min-h-[52px] px-4 py-2 rounded-xl text-left text-[15px] font-bold cursor-pointer transition-transform active:scale-[0.98]"
              style={{ color: "var(--gg-text)", ...(answers[question] === o.value && { borderColor: "var(--gg-text-muted)", background: "var(--gg-surface3)" }) }}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex justify-between gap-2">
          <Button variant="ghost" onClick={() => go(step - 1)}>
            Wstecz
          </Button>
          {question !== "who" && (
            <Button
              variant="ghost"
              onClick={() => {
                setAnswers({ ...answers, [question]: undefined });
                go(step + 1);
              }}
            >
              Pomiń
            </Button>
          )}
        </div>
      </>
    );
  } else {
    const offered = offeredPlans(plans, answers);
    const shown = offered[second ? 1 : 0] ?? offered[0];
    const other = offered.find((g) => g !== shown);
    const about = shown && aboutPlan(shown.name);
    content = (
      <>
        {shown ? (
          <>
            <div>
              <div className="text-label font-bold" style={{ color: "var(--gg-text-sub)" }}>
                {second ? "Drugi pasujący plan" : "Proponujemy Ci ten plan"}
              </div>
              {title(shown.name)}
              {about && (
                <>
                  <p className="text-[14px] font-semibold m-0 mt-1 num-tabular" style={{ color: "var(--gg-text)" }}>
                    {about.week}
                  </p>
                  <p className="text-[14px] m-0 mt-1" style={{ color: "var(--gg-text-sub)" }}>
                    {about.why}
                  </p>
                </>
              )}
            </div>
            <Button size="lg" fullWidth loading={busy} loadingText="Zapisuję plan" onClick={() => onChoose(shown.days[0]!)}>
              Wybieram ten plan
            </Button>
            <ul className="list-none m-0 p-0 flex flex-col" data-testid="plan-match-days">
              {shown.days.map((day, i) => (
                <li key={day.id} className="py-2.5" style={i > 0 ? { borderTop: "1px solid var(--gg-border)" } : undefined}>
                  <div className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>
                    {dayTitle(day)}
                  </div>
                  <div className="text-[13px] leading-5" style={{ color: "var(--gg-text-sub)" }}>
                    {day.items.map((item) => item.exercise.name).join(", ")}
                  </div>
                </li>
              ))}
            </ul>
            {other && (
              <Button variant="secondary" fullWidth disabled={busy} onClick={() => setSecond(!second)}>
                {`Zobacz też: ${other.name}`}
              </Button>
            )}
          </>
        ) : (
          <div>
            {title("Tego planu nie ma jeszcze na tym urządzeniu")}
            <p className="text-[14px] m-0 mt-1" style={{ color: "var(--gg-text-sub)" }}>
              Połącz się z internetem albo wybierz inny z gotowych planów.
            </p>
          </div>
        )}
        <div className="flex justify-between gap-2">
          <Button variant="ghost" disabled={busy} onClick={() => go(questions.length - 1)}>
            Wstecz
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onOpenPlans}>
            Gotowe plany
          </Button>
        </div>
      </>
    );
  }

  return (
    <section className="gg-card gg-look-card p-5 flex flex-col gap-4" data-testid="plan-match">
      {content}
    </section>
  );
}
