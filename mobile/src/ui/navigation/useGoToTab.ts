import { useRouter, useSegments } from "expo-router";
import { useCallback } from "react";
import type { TabId } from "./tabs";

/**
 * Opens a tab. From a screen above the tabs it closes that screen (a form with unsaved input asks first): `navigate`
 * would put a second set of tabs on top and leave the form alive underneath. On a tab `dismissTo` does nothing.
 */
export function useGoToTab(): (tab: TabId) => void {
  const router = useRouter();
  const onTabScreen = (useSegments() as string[])[1] === "(tabs)";
  return useCallback((tab) => (onTabScreen ? router.navigate(`/${tab}`) : router.dismissTo(`/${tab}`)), [router, onTabScreen]);
}
