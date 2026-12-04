import { Pressable, StyleSheet, Text, View } from "react-native";

/**
 * Full-screen failure state with a retry button. Exported by the layouts as expo-router's `ErrorBoundary`
 * (props `error`, `retry`), which renders outside the app's providers: no theme, no hooks, fixed colours.
 */
export function ErrorScreen({
  retry,
  title = "Coś poszło nie tak",
  message = "Wystąpił nieoczekiwany błąd. Twoje dane są zapisane na urządzeniu.",
}: {
  error?: Error;
  retry: () => unknown;
  title?: string;
  message?: string;
}) {
  return (
    <View style={styles.root} testID="error-screen">
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.message}>{message}</Text>
      <Pressable accessibilityRole="button" testID="error-retry" onPress={() => void retry()} style={styles.button}>
        <Text style={styles.buttonText}>Spróbuj ponownie</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 12, padding: 32, backgroundColor: "#111318" },
  title: { color: "#ffffff", fontSize: 18, fontWeight: "700", textAlign: "center" },
  message: { color: "#a0a4ae", fontSize: 14, lineHeight: 21, textAlign: "center" },
  button: { marginTop: 12, paddingHorizontal: 22, paddingVertical: 12, borderRadius: 12, backgroundColor: "#ffffff" },
  buttonText: { color: "#111318", fontSize: 14, fontWeight: "700" },
});
