import { Redirect, Stack } from "expo-router";
import { useSession } from "@/providers";
import { useTheme } from "@/theme";

// "reauthRequired" keeps the login screens reachable (the app stays usable meanwhile); an active session leaves them.
export default function AuthLayout() {
  const { state } = useSession();
  const { isDark } = useTheme();
  if (state.status === "active") return <Redirect href="/home" />;
  return <Stack screenOptions={{ headerShown: false, statusBarStyle: isDark ? "light" : "dark" }} />;
}
