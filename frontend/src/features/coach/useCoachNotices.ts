import { useEffect, useRef, useState } from "react";
import type { SettingsNotice } from "@/utils/personSettings";
import { coachApi, type CoachNotice } from "./coachApi";

interface Options {
  isOnline: boolean;
  /** During a workout nothing is asked, so the plans do not change under it. */
  isTraining: boolean;
  /** Reads the plans, the active plan and the settings again, so the card and the screens say the same. */
  refresh: () => Promise<unknown>;
}

/** The coach's changes the trainee has not accepted yet (ADR 074, 079). Plans and, apart, settings (ADR 174). They are already changed; accepting means "seen". */
export function useCoachNotices({ isOnline, isTraining, refresh }: Options): { notices: CoachNotice[]; onAccept: () => void; settingsNotices: SettingsNotice[]; onAcceptSettings: () => void } {
  const [notices, setNotices] = useState<CoachNotice[]>([]);
  const [settingsNotices, setSettingsNotices] = useState<SettingsNotice[]>([]);
  // The server still lists an accepted one when telling it failed.
  const accepted = useRef(new Set<string>());
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });

  useEffect(() => {
    if (!isOnline || isTraining) return;
    let current = true;
    const check = async (cameBack: boolean) => {
      if (document.visibilityState === "hidden") return;
      try {
        const isNew = (n: { id: string }) => !accepted.current.has(n.id);
        const { coach, notices: listed, settingsNotices: listedSettings = [] } = await coachApi.me();
        if (!current) return;
        const missed = [...listed, ...listedSettings].filter((n) => !isNew(n)).map((n) => n.id);
        if (missed.length > 0) coachApi.markSeen(missed).catch(() => undefined);
        const unread = listed.filter(isNew);
        const unreadSettings = listedSettings.filter(isNew);
        if (unread.length + unreadSettings.length === 0) {
          setNotices([]); // accepted on another device
          setSettingsNotices([]);
          // This device still has the plans from before the change.
          if (coach && cameBack) await refreshRef.current();
          return;
        }
        await refreshRef.current();
        if (!current) return;
        setNotices(unread.filter(isNew)); // "Akceptuj" may have come during the refresh
        setSettingsNotices(unreadSettings.filter(isNew));
      } catch {
        // Asked again when the app comes back to the front.
      }
    };
    void check(false);
    const onVisible = () => void check(true);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isOnline, isTraining]);

  const accept = (seen: { id: string }[]) => {
    const ids = seen.map((n) => n.id);
    ids.forEach((id) => accepted.current.add(id));
    coachApi.markSeen(ids).catch(() => undefined); // said again at the next check
  };
  return {
    notices: isTraining ? [] : notices,
    onAccept: () => {
      accept(notices);
      setNotices([]);
    },
    settingsNotices: isTraining ? [] : settingsNotices,
    onAcceptSettings: () => {
      accept(settingsNotices);
      setSettingsNotices([]);
    },
  };
}
