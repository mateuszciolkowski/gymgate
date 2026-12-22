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
  // Closed here; the server may still list them when marking them read failed.
  const closed = useRef(new Set<string>());
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  });

  useEffect(() => {
    if (!isOnline || isTraining) return;
    let current = true;
    const check = async () => {
      if (document.visibilityState === "hidden") return;
      try {
        const stillOpen = (n: CoachNotice) => !closed.current.has(n.id);
        const unread = (await coachApi.me()).notices.filter(stillOpen);
        if (!current) return;
        if (unread.length === 0) return setNotices([]); // closed on another device
        await refreshRef.current();
        if (current) setNotices(unread.filter(stillOpen)); // "OK" may have come during the refresh
      } catch {
        // Asked again when the app comes back to the front.
      }
    };
    void check();
    const onVisible = () => void check();
    // A notification came or was tapped while the app is open (`public/push-sw.js`).
    const onSignal = (e: MessageEvent) => {
      if (e.data === "coach-plan") void check();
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

  const close = () => {
    const ids = notices.map((n) => n.id);
    ids.forEach((id) => closed.current.add(id));
    setNotices([]);
    coachApi.markSeen(ids).catch(() => undefined);
  };

  return (
    <Modal isOpen onClose={close} title="Trener zmienił Twój plan" subtitle={notices[0].coachName}>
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
