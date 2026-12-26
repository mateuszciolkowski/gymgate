import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { accountRequest, isRetryable } from "@/utils/account";
import { SETUP_QUESTIONS, type SetupId } from "@/utils/firstSetup";
import { parseBodyGender } from "@/utils/muscleLoad";
import {
  goalHistory, loadBodyGender, loadProgressionSettings, loadRestEnabled, loadRestSeconds, loadWeightStep, loadWeightTracking,
  saveBodyGender, saveProgressionSettings, saveRestEnabled, saveRestSeconds, saveWeightStep, saveWeightTracking,
} from "@/utils/progressionStore";
import { showRetryToast, showToast } from "@/utils/toast";
import { changeGoal } from "@/utils/weeklyStreak";
import { QuestionStep } from "./QuestionStep";

/** The settings of a new user, right after the first plan (#540, ADR 103). Every answer is saved at once, the same places as Ustawienia → Trening. */
export function FirstSetupCard({ onDone }: { onDone: () => void }) {
  const { user, refreshUser } = useAuth();
  /** -1 = the invitation, then the questions. */
  const [step, setStep] = useState(-1);
  const [goal, setGoal] = useState<string>();
  const heading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    if (moved.current) heading.current?.focus();
  }, [step]);
  const go = (to: number) => {
    moved.current = true;
    if (to >= SETUP_QUESTIONS.length) onDone();
    else setStep(to);
  };

  const saveGoal = async (value: number) => {
    try {
      await accountRequest("/me", "PATCH", { weeklyGoals: changeGoal(goalHistory(user?.weeklyGoals), value, new Date()) });
      await refreshUser();
    } catch (error) {
      const message = error instanceof Error ? error.message : "Nie udało się zapisać celu";
      if (isRetryable(error)) showRetryToast(message, () => void saveGoal(value));
      else showToast(message);
    }
  };
  const current: Record<SetupId, string | undefined> = {
    goal: goal ?? user?.weeklyGoals?.at(-1)?.goal.toString(),
    suggestions: loadProgressionSettings().enabled ? "1" : "0",
    rest: loadRestEnabled() ? String(loadRestSeconds()) : "0",
    step: String(loadWeightStep()),
    weight: loadWeightTracking(false) ? "1" : "0",
    body: loadBodyGender(),
  };
  const save = (id: SetupId, value: string) => {
    if (id === "goal") {
      setGoal(value);
      void saveGoal(Number(value));
    }
    if (id === "suggestions") saveProgressionSettings({ ...loadProgressionSettings(), enabled: value === "1" });
    if (id === "rest") {
      saveRestEnabled(value !== "0");
      if (value !== "0") saveRestSeconds(Number(value));
    }
    if (id === "step") saveWeightStep(Number(value));
    if (id === "weight") saveWeightTracking(value === "1");
    if (id === "body") saveBodyGender(parseBodyGender(value));
  };

  const question = SETUP_QUESTIONS[step];
  const title = (text: string) => (
    <h2 ref={heading} tabIndex={-1} className="font-barlow font-extrabold text-[20px] leading-tight m-0 outline-none" style={{ color: "var(--gg-text)" }}>
      {text}
    </h2>
  );
  return (
    <section className="gg-card gg-look-card p-5 flex flex-col gap-4" data-testid="first-setup">
      {question ? (
        <QuestionStep
          count={`Ustawienie ${step + 1} z ${SETUP_QUESTIONS.length}`}
          heading={title(question.title)}
          hint={question.hint}
          options={question.options}
          value={current[question.id]}
          onPick={(value) => {
            save(question.id, value);
            go(step + 1);
          }}
          onBack={() => go(step - 1)}
          onSkip={() => go(step + 1)}
        />
      ) : (
        <>
          <div>
            {title("Plan jest gotowy")}
            <p className="text-[14px] m-0 mt-1" style={{ color: "var(--gg-text-sub)" }}>
              Zostały ustawienia treningu. Zmienisz je zawsze w Ustawieniach.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Button size="lg" fullWidth onClick={onDone}>
              Zostaw domyślne
            </Button>
            <Button variant="secondary" size="lg" fullWidth onClick={() => go(0)}>
              Ustaw po swojemu
            </Button>
          </div>
        </>
      )}
    </section>
  );
}
