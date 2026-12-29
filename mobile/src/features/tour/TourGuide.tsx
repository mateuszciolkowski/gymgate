import { useGlobalSearchParams, usePathname, useRouter, useSegments } from "expo-router";
import { useEffect, useEffectEvent, useSyncExternalStore } from "react";
import type { Workout } from "@/domain/types";
import { isLastStep, isTabStep, pressedByNext, STEP_TAB, TOUR_SKIPPED, tourCount, tourStep, type TourContext, type TourStepId } from "@/domain/tour";
import { useHasFinishedWorkout, usePlansForNewWorkout } from "@/features/workouts/queries";
import { useDb } from "@/providers";
import { onTourTargetUsed, pressTourTarget, useGoToTab } from "@/ui";
import { loadTourSeen, saveTourSeen } from "@/features/settings/progressionStore";
import { TourOverlay } from "./TourOverlay";
import { subscribeTour, tourChanged, tourVersion } from "./tourStore";

/** The guide for a new user (ADR 100, PWA useTour + Tour): lights up the button to press next. */
export function TourGuide({ active }: { active: Workout | null }) {
  const { userId } = useDb();
  useSyncExternalStore(subscribeTour, tourVersion);
  const seen = loadTourSeen(userId);
  const finished = useHasFinishedWorkout();
  // Someone who knows the app costs nothing more than this check.
  return finished && !seen.some((m) => m.startsWith("topic-")) ? null : <Guide active={active} userId={userId} finished={finished} />;
}

function Guide({ active, userId, finished }: { active: Workout | null; userId: string; finished: boolean }) {
  const segments = useSegments() as string[];
  const pathname = usePathname();
  const { part } = useGlobalSearchParams<{ part?: string }>();
  const router = useRouter();
  const goToTab = useGoToTab();
  const hasPlan = usePlansForNewWorkout(userId).some((p) => p.creatorUserId === userId);
  const seen = loadTourSeen(userId);
  let place: TourContext["place"] = "other";
  const tab = segments[2];
  if (segments[1] === "(tabs)") place = tab === "home" || tab === "plans" || tab === "exercises" || tab === "trainings" || tab === "stats" || tab === "settings" ? tab : "tab";
  else if (pathname === "/training-settings" && (part ?? "hints") === "hints") place = "training";
  else if (active && pathname === `/workout/${active.id}`) place = "workout";
  else if (pathname === "/program-edit") place = "plan";
  else if (pathname === "/plan-form") place = "day";
  const step = tourStep(
    { place, finished, hasPlan, started: finished || active !== null, active: active !== null, exercises: active?.items.length ?? 0, sets: active?.items.reduce((n, i) => n + i.sets.length, 0) ?? 0 },
    seen,
  );

  /** The lit button was pressed; it does its own work. */
  const used = () => {
    if (!step) return;
    saveTourSeen(userId, [...loadTourSeen(userId), step]);
    tourChanged();
  };
  const pressed = useEffectEvent((id: TourStepId) => {
    if (id === step) used();
  });
  useEffect(() => onTourTargetUsed((id) => pressed(id)), []);
  if (!step) return null;
  const last = isLastStep(step, seen);
  /** "Dalej" presses what only shows something: a tab, a list, a screen, the window of a new workout. The rest is left for the user. */
  const next = () => {
    used();
    if (pressedByNext(step)) pressTourTarget(step);
    if (isTabStep(step)) goToTab(STEP_TAB[step]);
    if (step === "train" && !last) router.push("/workout-new");
  };
  const skip = () => {
    saveTourSeen(userId, TOUR_SKIPPED);
    tourChanged();
  };
  return <TourOverlay step={step} count={tourCount(step, seen)} last={last} onNext={next} onSkip={skip} />;
}
