import { Redirect, Stack, usePathname, useRouter, useSegments } from "expo-router";
import { useState } from "react";
import { Platform } from "react-native";
import { useActiveWorkout, useInitialPullDone } from "@/features/workouts/queries";
import { AbandonedWorkoutDialog } from "@/features/workouts/AbandonedWorkoutDialog";
import { NumPadProvider } from "@/features/workouts/NumPad";
import { ContinuePill } from "@/features/workouts/ContinuePill";
import { useTimerOfWorkout } from "@/features/workouts/customTimerStore";
import { useSetCountOfWorkout } from "@/features/workouts/setCountStore";
import { useUnitsFromHistory } from "@/features/workouts/useUnitsFromHistory";
import { useLiveActivity } from "@/features/liveActivity";
import { logoutWithPrompt } from "@/features/auth";
import { useCoachNews, useIsCoach } from "@/features/coach";
import { DownloadScreen } from "@/features/sync/DownloadScreen";
import { FeedbackModal, useShake } from "@/features/feedback";
import { TourGuide, TutorialModal } from "@/features/tour";
import { StatusFrame } from "@/features/sync/StatusFrame";
import { useDbOptional, useSession } from "@/providers";
import { useTheme } from "@/theme";
import { chooseLogout, showRetryToast } from "@/ui";
import { NavShell } from "@/ui/navigation/NavShell";

// expo-router: a crashing screen of the signed-in app shows a retry state; session and providers above stay mounted.
export { ErrorScreen as ErrorBoundary } from "@/ui";

// Bar, drawer and banners sit above the stack so they stay on every screen (D-09).
export default function AppLayout() {
  const { state } = useSession();
  const db = useDbOptional();
  if (state.status === "signedOut" || !db) return <Redirect href="/login" />;
  return <Gate />;
}

/** Until the first snapshot is stored the app shows "pobieranie danych" instead of an empty app. */
function Gate() {
  const { state } = useSession();
  const pulled = useInitialPullDone();
  return !pulled && state.status === "active" ? <DownloadScreen /> : <Shell />;
}

function Shell() {
  const { theme, isDark } = useTheme();
  const { state, logout, session } = useSession();
  const active = useActiveWorkout();
  const pulled = useInitialPullDone();
  const router = useRouter();
  const isCoach = useIsCoach();
  const [feedbackScreen, setFeedbackScreen] = useState<string | null>(null);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const segments = useSegments() as string[];
  const pathname = usePathname();
  useLiveActivity();
  useTimerOfWorkout();
  useUnitsFromHistory();
  useSetCountOfWorkout();
  useCoachNews(!!active);
  // Shake opens "Zgłoś uwagę" with the current screen as context (#145); not while the form is already open.
  useShake(() => setFeedbackScreen((segments[1] === "(tabs)" ? segments[2] : segments[1]) ?? ""), feedbackScreen === null);
  const user = state.user ? { firstName: state.user.firstName, lastName: state.user.lastName, email: state.user.email } : null;
  const onLogout = (): Promise<void> =>
    logoutWithPrompt(logout, chooseLogout).catch(() => showRetryToast("Nie udało się wylogować", () => void onLogout()));
  return (
    <NumPadProvider screen={pathname}>
    <NavShell
      user={user}
      onLogout={() => void onLogout()}
      workoutPill={active ? <ContinuePill workout={active} /> : undefined}
      onFeedback={setFeedbackScreen}
      onTutorial={() => setTutorialOpen(true)}
      onClients={isCoach ? () => router.navigate("/clients") : undefined}
      hideBar={!!active && pathname === `/workout/${active.id}`}
    >
      <StatusFrame>
        <Stack screenOptions={{ headerShown: false, animation: Platform.OS === "android" ? "slide_from_right" : "default", statusBarStyle: isDark ? "light" : "dark", contentStyle: { backgroundColor: theme.colors.bg } }}>
          <Stack.Screen name="workout-new" options={{ presentation: "transparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } }} />
          <Stack.Screen name="exercise-picker" options={{ presentation: "transparentModal", animation: "slide_from_bottom", contentStyle: { backgroundColor: "transparent" } }} />
        </Stack>
      </StatusFrame>
      {/* Before the first pull an old account looks new, so the guide waits for it. */}
      {pulled ? <TourGuide active={active} /> : null}
      {active ? <AbandonedWorkoutDialog workout={active} /> : null}
      <TutorialModal isOpen={tutorialOpen} onClose={() => setTutorialOpen(false)} />
      {feedbackScreen !== null ? (
        <FeedbackModal screen={feedbackScreen} send={(input) => session.sendFeedback(input)} onClose={() => setFeedbackScreen(null)} />
      ) : null}
    </NavShell>
    </NumPadProvider>
  );
}
