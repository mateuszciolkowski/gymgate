import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import Storage from "expo-sqlite/kv-store";
import { useEffect } from "react";
import { View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { DbProvider, SessionProvider, SyncProvider, useSession } from "@/providers";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { ToastHost } from "@/ui/ToastHost";
import { ThemeProvider, useTheme } from "@/theme";
import { fontAssets } from "@/theme/fontAssets";
import { ErrorScreen, LoadingBlock } from "@/ui";

// expo-router: catches render errors of every route below instead of closing the app.
export { ErrorScreen as ErrorBoundary } from "@/ui";

void SplashScreen.preventAutoHideAsync();
setProgressionStore(Storage);

function ThemedStack() {
  const { theme, isDark } = useTheme();
  const { ready, restoreFailed, retryRestore } = useSession();
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      {ready ? (
        <>
          {/* Every navigator sets it: without it a screen takes the colour from the phone's mode, not from the theme. */}
          <Stack screenOptions={{ headerShown: false, statusBarStyle: isDark ? "light" : "dark", contentStyle: { backgroundColor: theme.colors.bg } }} />
          <ToastHost />
        </>
      ) : restoreFailed ? (
        <ErrorScreen
          retry={retryRestore}
          title="Nie udało się otworzyć danych"
          message="Odblokuj telefon i spróbuj ponownie. Twoje dane i sesja są nienaruszone."
        />
      ) : (
        <View style={{ flex: 1, backgroundColor: theme.colors.bg }}>
          <LoadingBlock text="Ładowanie..." />
        </View>
      )}
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts(fontAssets);

  useEffect(() => {
    if (fontsLoaded || fontError) void SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <KeyboardProvider>
          <ThemeProvider storage={Storage}>
            <SessionProvider>
              <DbProvider>
                <SyncProvider>
                  <ThemedStack />
                </SyncProvider>
              </DbProvider>
            </SessionProvider>
          </ThemeProvider>
        </KeyboardProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
