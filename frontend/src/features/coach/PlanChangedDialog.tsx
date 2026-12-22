import { useEffect, useRef, useState } from "react";
import { Button, Modal } from "@/components/ui";
import { coachApi, type CoachNotice } from "./coachApi";
import { NoticeBody } from "./NoticeBody";
import { noticeText } from "./noticeText";

interface Props {
  isOnline: boolean;
  /** A running workout is never interrupted: the question waits until it ends. */
  isTraining: boolean;
  /** Reads the plans and the active plan again, so the dialog and the screens say the same. */
  refresh: () => Promise<unknown>;
  onOpenPlans: () => void;
}

/** "Trener zmienił Twój plan": every unread change in one dialog, once (ADR 074). */
export function PlanChangedDialog({ isOnline, isTraining, refresh, onOpenPlans }: Props) {
  const [notices, setNotices] = useState<CoachNotice[]>([]);
  // Closed here, so not shown again before the next start.
  const closed = useRef(new Set<string>());
  // Read with a button; the server still lists them when marking them read failed.
  const read = useRef(new Set<string>());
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
        const stillOpen = (n: CoachNotice) => !closed.current.has(n.id);
        const { coach, notices: listed } = await coachApi.me();
        if (!current) return;
        const missed = listed.filter((n) => read.current.has(n.id)).map((n) => n.id);
        if (missed.length > 0) coachApi.markSeen(missed).catch(() => undefined);
        const unread = listed.filter(stillOpen);
        if (unread.length === 0) {
          setNotices([]); // closed on another device
          // The change may have been read there: this device still has the plans from before it.
          if (coach && cameBack) await refreshRef.current();
          return;
        }
        await refreshRef.current();
        if (current) setNotices(unread.filter(stillOpen)); // "OK" may have come during the refresh
      } catch {
        // Asked again when the app comes back to the front.
      }
    };
    void check(false);
    const onVisible = () => void check(true);
    // A notification came or was tapped while the app is open (`public/push-sw.js`).
    const onSignal = (e: MessageEvent) => {
      if (e.data === "coach-plan") void check(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    navigator.serviceWorker?.addEventListener("message", onSignal);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", onVisible);
      navigator.serviceWorker?.removeEventListener("message", onSignal);
    };
  }, [isOnline, isTraining]);

  if (notices.length === 0 || isTraining) return null;

  /** A tap outside may be an accident, and there is no way back to a read change: it only hides until the next start. */
  const hide = () => {
    notices.forEach((n) => closed.current.add(n.id));
    setNotices([]);
  };
  const close = () => {
    const ids = notices.map((n) => n.id);
    ids.forEach((id) => read.current.add(id));
    hide();
    coachApi.markSeen(ids).catch(() => undefined);
  };

  return (
    <Modal isOpen onClose={hide} title="Trener zmienił Twój plan" subtitle={notices[0].coachName}>
      <div className="flex flex-col gap-5 overflow-y-auto" style={{ maxHeight: "55vh" }}>
        {notices.map((n) => (
          <NoticeBody key={n.id} text={noticeText(n)} />
        ))}
      </div>
      <div className="flex flex-col gap-2.5 mt-5">
        <Button size="md" fullWidth onClick={close}>
          OK
        </Button>
        <Button
          variant="secondary"
          size="md"
          fullWidth
          onClick={() => {
            close();
            onOpenPlans();
          }}
        >
          Zobacz plan
        </Button>
      </div>
    </Modal>
  );
}
