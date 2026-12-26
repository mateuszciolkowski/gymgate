import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { DumbbellIcon } from "@/components/icons";
import { ExercisePhotoButton } from "@/features/exercises/components/ExercisePhotoButton";
import { mainParts } from "@/features/exercises/musclePick";
import type { Exercise, WorkoutPlan } from "@/types";
import { bodyPartLabel } from "@/utils/muscles";
import { dayTitle } from "@/utils/planDays";
import { aboutPlan, offeredPlans, PLAN_QUESTION_ORDER, PLAN_QUESTIONS, planOptions, type PlanAnswers } from "@/utils/planMatch";

interface PlanMatchCardProps {
  plans: WorkoutPlan[];
  /** For the photos of the proposed plan; a plan row only has names. */
  exercises?: Exercise[];
  /** Saves the whole plan as the user's own and makes it active; gets the plan's first day. */
  onChoose: (firstDay: WorkoutPlan) => void;
  busy?: boolean;
  onOpenPlans: () => void;
  onEmptyWorkout: () => void;
}

/** Start without an own plan (ADR 100): a few questions, one tap each, then the built-in plan that fits and a second one. */
export function PlanMatchCard({ plans, exercises, onChoose, busy = false, onOpenPlans, onEmptyWorkout }: PlanMatchCardProps) {
  const [answers, setAnswers] = useState<PlanAnswers>({});
  /** -1 = the invitation, then the questions, then the proposal. */
  const [step, setStep] = useState(-1);
  const [second, setSecond] = useState(false);
  /** The day of the proposed plan on the screen. */
  const [dayIndex, setDayIndex] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    // A new question replaces the one with the focus, so a screen reader is taken to it.
    if (moved.current) heading.current?.focus();
  }, [step]);

  const go = (to: number) => {
    moved.current = true;
    setSecond(false);
    setDayIndex(0);
    setStep(to);
  };
  const question = step >= 0 ? PLAN_QUESTION_ORDER[step] : undefined;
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
    content = (
      <>
        <div>
          <div className="text-label font-bold num-tabular" style={{ color: "var(--gg-text-sub)" }}>
            {`Pytanie ${step + 1} z ${PLAN_QUESTION_ORDER.length}`}
          </div>
          {title(PLAN_QUESTIONS[question].title)}
        </div>
        <div className="flex flex-col gap-2">
          {planOptions(question, answers).map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={answers[question] === o.value}
              onClick={() => {
                // The focus answers differ between the two versions, so another version starts that one over.
                setAnswers({ ...answers, ...(question === "who" && o.value !== answers.who && { focus: undefined }), [question]: o.value });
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
    const day = shown?.days[dayIndex];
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
            <div>
              <div role="group" aria-label="Dzień planu" className="gg-tabs gg-tabs-quiet flex">
                {shown.days.map((d, i) => (
                  <button key={d.id} type="button" aria-pressed={i === dayIndex} onClick={() => setDayIndex(i)} className="gg-tab flex-1 min-h-11 px-1 text-[13px] font-bold cursor-pointer transition-all">
                    {dayTitle(d)}
                  </button>
                ))}
              </div>
              <ol className="list-none m-0 mt-1 p-0 flex flex-col" data-testid="plan-match-day">
                {day?.items.map((item, i) => {
                  const exercise = exercises?.find((e) => e.id === item.exerciseId);
                  return (
                    <li key={item.id} className="min-h-[64px] py-2.5 flex items-center gap-3" style={i > 0 ? { borderTop: "1px solid var(--gg-border)" } : undefined}>
                      {exercise?.photos?.length ? (
                        <ExercisePhotoButton photos={exercise.photos} exerciseName={exercise.name} thumbnail size={44} />
                      ) : (
                        <span className="w-11 h-11 shrink-0 rounded-[10px] flex items-center justify-center" style={{ background: "var(--gg-surface2)", color: "var(--gg-text-muted)" }} aria-hidden="true">
                          <DumbbellIcon className="w-5 h-5" />
                        </span>
                      )}
                      <div className="min-w-0">
                        <div className="text-[15px] leading-5 font-bold" style={{ color: "var(--gg-text)" }}>
                          {item.exercise.name}
                        </div>
                        <div className="text-[13px] leading-[18px]" style={{ color: "var(--gg-text-sub)" }}>
                          {mainParts(exercise ?? item.exercise).map(bodyPartLabel).join(", ")}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
            {other && (
              <Button variant="secondary" fullWidth disabled={busy} onClick={() => {
                  setSecond(!second);
                  setDayIndex(0);
                }}>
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
          <Button variant="ghost" disabled={busy} onClick={() => go(PLAN_QUESTION_ORDER.length - 1)}>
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
