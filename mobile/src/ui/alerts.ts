import { Alert, Linking } from "react-native";
import { NotFoundLocalError } from "@/db/repositories/common";
import { showToast } from "./toast";

/** Native replacement for the PWA `alert(message)`. */
export function showAlert(message: string, title?: string): void {
  Alert.alert(title ?? "", message);
}

/** Opens a web page in the system browser. */
export function openUrl(url: string): void {
  Linking.openURL(url).catch(() => showToast("Nie udało się otworzyć przeglądarki."));
}

export const DELETED_ELSEWHERE = "Ten element został usunięty na innym urządzeniu.";
export const WRITE_FAILED = "Nie udało się zapisać zmiany.";

/**
 * For writes in press handlers that have no error handling of their own: a throw there is an uncaught error (a crash
 * in Release). The usual cause is a record deleted in the PWA whose pull landed while a dialog was open.
 */
export function guardWrite<T>(run: () => T): T | undefined {
  try {
    return run();
  } catch (error) {
    const gone = error instanceof NotFoundLocalError;
    if (!gone) console.warn("write failed:", error);
    if (gone) showAlert(DELETED_ELSEWHERE);
    else showToast(WRITE_FAILED);
    return undefined;
  }
}

/** Native replacement for the PWA `confirm(message)`; resolves true on the confirm button. */
export function confirmAlert(message: string, confirmLabel = "OK", cancelLabel = "Anuluj"): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      "",
      message,
      [
        { text: cancelLabel, style: "cancel", onPress: () => resolve(false) },
        { text: confirmLabel, onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

export const DISCARD_TITLE = "Niezapisane zmiany";
export const DISCARD_MESSAGE = "Wyjść bez zapisywania? Wpisane dane przepadną.";

/** Asked before a tap outside a form drops what was typed (#291); resolves true on "Wyjdź". */
export function confirmDiscard(): Promise<boolean> {
  return new Promise((resolve) => {
    Alert.alert(
      DISCARD_TITLE,
      DISCARD_MESSAGE,
      [
        { text: "Zostań", style: "cancel", onPress: () => resolve(false) },
        { text: "Wyjdź", style: "destructive", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    );
  });
}

/** Three-way choice for logging out with unsent changes. Resolves null on cancel. */
export function chooseLogout(pending: number): Promise<"keep" | "discard" | null> {
  return new Promise((resolve) => {
    Alert.alert(
      "Niewysłane zmiany",
      `Masz niewysłane zmiany (${pending}). Zachowaj dane na urządzeniu, aby wysłać je po ponownym zalogowaniu, albo porzuć je i wyloguj się.`,
      [
        { text: "Anuluj", style: "cancel", onPress: () => resolve(null) },
        { text: "Zachowaj dane", onPress: () => resolve("keep") },
        { text: "Porzuć zmiany", style: "destructive", onPress: () => resolve("discard") },
      ],
      { cancelable: true, onDismiss: () => resolve(null) },
    );
  });
}
