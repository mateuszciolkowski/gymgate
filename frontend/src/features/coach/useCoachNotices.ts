import { useEffect, useRef, useState } from "react";
import { coachApi, type CoachNotice } from "./coachApi";

interface Options {
  isOnline: boolean;
  /** During a workout nothing is asked, so the plans do not change under it. */
  isTraining: boolean;
  /** Reads the plans and the active plan again, so the card and the screens say the same. */
  refresh: () => Promise<unknown>;
}

/** The coach's changes the trainee has not accepted yet (ADR 074, 079). The plan is already changed; accepting means "seen". */
export function useCoachNotices({ isOnline, isTraining, refresh }: Options): { notices: CoachNotice[]; onAccept: () => void } {
  const [notices, setNotices] = useState<CoachNotice[]>([]);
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
        const isNew = (n: CoachNotice) => !accepted.current.has(n.id);
        const { coach, notices: listed } = await coachApi.me();
        if (!current) return;
        const missed = listed.filter((n) => !isNew(n)).map((n) => n.id);
        if (missed.length > 0) coachApi.markSeen(missed).catch(() => undefined);
        const unread = listed.filter(isNew);
        if (unread.length === 0) {
          setNotices([]); // accepted on another device
          // This device still has the plans from before the change.
          if (coach && cameBack) await refreshRef.current();
          return;
        }
        await refreshRef.current();
        if (current) setNotices(unread.filter(isNew)); // "Akceptuj" may have come during the refresh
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

  const onAccept = () => {
    const ids = notices.map((n) => n.id);
    ids.forEach((id) => accepted.current.add(id));
    setNotices([]);
    coachApi.markSeen(ids).catch(() => undefined); // said again at the next check
  };
  return { notices: isTraining ? [] : notices, onAccept };
}
