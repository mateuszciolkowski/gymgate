import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Invite } from "@/components/ui";
import { mainParts } from "@/features/exercises/musclePick";
import { PlanExerciseRow } from "@/features/plans/components/PlanExerciseRow";
import type { Exercise, WorkoutPlan } from "@/types";
import { QuestionStep } from "./QuestionStep";
import { bodyPartLabel } from "@/utils/muscles";
import { dayTitle } from "@/utils/planDays";
import { aboutPlan, canMatchPlan, offeredPlans, PLAN_QUESTION_ORDER, PLAN_QUESTIONS, togglePart, type FocusPart, type PlanAnswers } from "@/utils/planMatch";
import { fittedDays, tailorNote, tailorPlan } from "@/utils/planTailor";

interface PlanMatchCardProps {
  plans: WorkoutPlan[];
  /** For the photos of the proposed plan; a plan row only has names. */
  exercises?: Exercise[];
  /** Opened from Plany (ADR 115): the questions start at once and "Zamknij" stands in place of "Pomiń". */
  onClose?: () => void;
  /** Saves the whole plan as the user's own and makes it active; gets the plan's first day and the exercises changed to the answers, by day (ADR 115). */
  onChoose: (firstDay: WorkoutPlan, fitted: ReadonlyMap<string, string[]> | null) => void;
  busy?: boolean;
  onOpenPlans: () => void;
  onEmptyWorkout?: () => void;
  /** The X in the corner (#578): Start proposes no plan any more. */
  onDismiss?: () => void;
}

const NONE: Exercise[] = [];
const WHY_ITEM = { focus: "dodane dla Ciebie", machine: "na maszynie" };

/** Start without an own plan (ADR 100): a few questions, one tap each, then the built-in plan that fits and a second one. */
export function PlanMatchCard({ plans, exercises = NONE, onChoose, busy = false, onOpenPlans, onEmptyWorkout, onDismiss, onClose }: PlanMatchCardProps) {
  const [answers, setAnswers] = useState<PlanAnswers>({});
  /** -1 = the invitation, then the questions, then the proposal. */
  const [step, setStep] = useState(onClose ? 0 : -1);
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
  const available = canMatchPlan(plans);

  const title = (text: string) => (
    <h2 ref={heading} tabIndex={-1} className="font-barlow font-extrabold text-[20px] leading-tight m-0 outline-none" style={{ color: "var(--gg-text)" }}>
      {text}
    </h2>
  );
  let content;
  if (step < 0) {
    content = (
      <div className="relative">
        <Invite photo={available ? "hip" : undefined} title={title(available ? "Znajdźmy plan dla Ciebie" : "Zacznij bez planu")} text={available ? "Odpowiedz na 7 krótkich pytań. Plan zawsze możesz zmienić." : "Gotowe plany pobiorą się po połączeniu z internetem."}>
          {available ? (
            <div className="flex flex-col gap-1">
              <Button data-tour="plan" size="lg" fullWidth onClick={() => go(0)}>Dobierz plan</Button>
              <Button variant="ghost" fullWidth onClick={onOpenPlans}>Zobacz gotowe plany</Button>
            </div>
          ) : (
            <Button size="lg" fullWidth onClick={onEmptyWorkout}>Trenuj bez planu</Button>
          )}
        </Invite>
        {/* Its own background: some themes have none, and the photo under it is white. */}
        {onDismiss && (
          <IconButton label="Nie proponuj planu" size={32} className={`!absolute ${available ? "top-2 right-2" : "-top-2 -right-2"} !rounded-full`} style={{ background: "var(--gg-surface)" }} onClick={onDismiss}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </IconButton>
        )}
      </div>
    );
  } else if (question) {
    content = (
      <QuestionStep
        count={`Pytanie ${step + 1} z ${PLAN_QUESTION_ORDER.length}`}
        heading={title(PLAN_QUESTIONS[question].title)}
        hint={PLAN_QUESTIONS[question].hint}
        options={PLAN_QUESTIONS[question].options}
        value={answers[question]}
        onPick={(value) => {
          if (question === "parts") setAnswers({ ...answers, parts: togglePart(answers.parts, value as FocusPart) });
          else {
            setAnswers({ ...answers, [question]: value });
            go(step + 1);
          }
        }}
        onNext={question === "parts" ? () => go(step + 1) : undefined}
        onBack={() => (step === 0 && onClose ? onClose() : go(step - 1))}
        onSkip={
          question === "who" || question === "parts"
            ? undefined
            : () => {
                setAnswers({ ...answers, [question]: undefined });
                go(step + 1);
              }
        }
      />
    );
  } else {
    const offered = offeredPlans(plans, answers);
    const shown = offered[second ? 1 : 0] ?? offered[0];
    const other = offered.find((g) => g !== shown);
    const about = shown && aboutPlan(shown.name);
    const tailored = shown ? tailorPlan(shown.days.map((d) => d.items), answers, exercises) : [];
    const note = shown && tailorNote(answers, tailored, shown.days.map((d) => d.items.length));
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
                  {note && (
                    <p data-testid="plan-match-note" className="text-[14px] font-semibold m-0 mt-1" style={{ color: "var(--gg-text)" }}>
                      {note}
                    </p>
                  )}
                </>
              )}
            </div>
            <Button size="lg" fullWidth loading={busy} loadingText="Zapisuję plan" onClick={() => onChoose(shown.days[0]!, fittedDays(shown.days, tailored))}>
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
                {tailored[dayIndex]?.map((item, i) => {
                  const exercise = exercises.find((e) => e.id === item.exerciseId);
                  const known = exercise ?? shown.days[dayIndex]?.items.find((x) => x.exerciseId === item.exerciseId)?.exercise;
                  const parts = known ? mainParts(known).map(bodyPartLabel).join(", ") : "";
                  return (
                    <PlanExerciseRow key={item.exerciseId} exercise={exercise} name={item.name} sub={[parts, item.why && WHY_ITEM[item.why]].filter(Boolean).join(" · ")} first={i === 0} />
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
          <Button variant="ghost" disabled={busy} onClick={onClose ?? onOpenPlans}>
            {onClose ? "Zamknij" : "Gotowe plany"}
          </Button>
        </div>
      </>
    );
  }

  return (
    <section className={onClose ? "flex flex-col gap-4" : "gg-card gg-look-card p-5 flex flex-col gap-4"} data-testid="plan-match">
      {content}
    </section>
  );
}
