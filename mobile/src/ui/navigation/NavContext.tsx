import { createContext, useContext } from "react";
import type { TabId } from "./tabs";

export interface NavUser {
  firstName: string;
  lastName: string;
  email: string;
}

interface NavContextValue {
  drawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  /** A tab (main) screen: the top strip shows the ☰ button there (#141). */
  onTabScreen: boolean;
  /** The tab on the screen, or the one under a sub-screen; coming back from a sub-screen does not change it. */
  lastTab: TabId;
}

export const NavContext = createContext<NavContextValue | null>(null);

/** Changes each time a tab is entered from another tab: plays the entrance of its screen again (#613). */
export const useLastTab = (): TabId | null => useContext(NavContext)?.lastTab ?? null;

export function useNav(): NavContextValue {
  const ctx = useContext(NavContext);
  if (!ctx) throw new Error("useNav must be used inside <NavShell>");
  return ctx;
}
