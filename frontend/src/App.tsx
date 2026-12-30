import { useState } from "react";
import { useNavigation, useTheme } from "./hooks";
import { useBackLayer } from "./hooks/useBackLayer";
import { useAuth } from "./contexts/AuthContext";
import { lazyScreen } from "./utils/lazyScreen";
import { SHARED_PATH } from "./utils/workoutShare";
import {
  ConfirmEmailScreen,
  ForgotPasswordScreen,
  LoginScreen,
  RegisterScreen,
  ResetPasswordScreen,
} from "./features/auth";

const loadApp = () => import("./components/app/AuthenticatedApp").then((m) => m.AuthenticatedApp);
/** For people without an account (ADR 156). */
const SharedWorkoutPage = lazyScreen(() => import("./features/share/SharedWorkoutPage").then((m) => m.SharedWorkoutPage));
/** Apart from the login screens (#477); with a saved session it starts loading at once. */
const AuthenticatedApp = lazyScreen(loadApp);
if (localStorage.getItem("gymgate_token")) void loadApp().catch(() => undefined);

// Pages opened from links in e-mails. They are shown whether or not a user is
// logged in here: the native app's users open them in a browser too.
const PUBLIC_PAGES: Record<string, () => React.ReactElement> = {
  "/reset-password": ResetPasswordScreen,
  "/confirm-email": ConfirmEmailScreen,
};

function App() {
  const { user, isLoading, login, register } = useAuth();
  const { theme, setTheme, followSystem, setFollowSystem } = useTheme();
  const [authScreen, setAuthScreen] = useState<"login" | "register" | "forgot">("login");

  const { activeTab, setActiveTab, screen, setScreen } =
    useNavigation("home");

  useBackLayer(!isLoading && !user && authScreen !== "login", () => setAuthScreen("login"), "screen");

  const PublicPage = PUBLIC_PAGES[window.location.pathname.replace(/\/+$/, "")];
  if (PublicPage) return <PublicPage />;
  if (window.location.pathname.startsWith(SHARED_PATH)) return <SharedWorkoutPage />;

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "var(--gg-bg)" }}>
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-10 h-10 rounded-full border-2 animate-spin"
            style={{ borderColor: "var(--gg-a1)", borderTopColor: "transparent" }}
          />
          <p className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Wczytywanie…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    if (authScreen === "register") {
      return (
        <RegisterScreen
          onRegister={register}
          onSwitchToLogin={() => setAuthScreen("login")}
        />
      );
    }
    if (authScreen === "forgot") {
      return <ForgotPasswordScreen onBackToLogin={() => setAuthScreen("login")} />;
    }
    return (
      <LoginScreen
        onLogin={login}
        onSwitchToRegister={() => setAuthScreen("register")}
        onForgotPassword={() => setAuthScreen("forgot")}
      />
    );
  }

  return (
    <AuthenticatedApp
      activeTab={activeTab}
      setActiveTab={setActiveTab}
      screen={screen}
      setScreen={setScreen}
      theme={theme}
      setTheme={setTheme}
      followSystem={followSystem}
      setFollowSystem={setFollowSystem}
    />
  );
}

export default App;
