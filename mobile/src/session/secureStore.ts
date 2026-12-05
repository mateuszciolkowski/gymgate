import * as SecureStore from "expo-secure-store";

/** Keychain (iOS) / Keystore (Android) wrapper. Keys must match [A-Za-z0-9._-]. */
export const SESSION_KEYS = {
  accessToken: "gymgate.accessToken",
  refreshToken: "gymgate.refreshToken",
} as const;

/**
 * The default (WHEN_UNLOCKED) refuses reads while the phone is locked, and a Live Activity button can wake the app
 * then. An existing entry takes the new accessibility on its next write.
 */
const OPTIONS: SecureStore.SecureStoreOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK };

export const secureStore = {
  get: (key: string): Promise<string | null> => SecureStore.getItemAsync(key, OPTIONS),
  set: (key: string, value: string): Promise<void> => SecureStore.setItemAsync(key, value, OPTIONS),
  remove: (key: string): Promise<void> => SecureStore.deleteItemAsync(key, OPTIONS),
};
