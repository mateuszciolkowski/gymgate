import { useSegments } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { noticeText, type CoachMe, type CoachNotice } from "@/domain/coachNotice";
import { useSession, useSync } from "@/providers";
import { Button, Modal, useAnyWindowOpen, useGoToTab } from "@/ui";
import { setIsCoach } from "./coachStore";
import { NoticeBody } from "./NoticeBody";

type Api = ReturnType<typeof useSession>["session"]["api"];
const markSeen = (api: Api, ids: string[]) => void api.post("/api/coach/notices/seen", { ids }).catch(() => undefined);

/** Screens shown as windows over the app. */
const WINDOW_SCREENS = ["workout-new", "exercise-picker"];

/**
 * "Trener zmienił Twój plan" (PWA PlanChangedDialog): every unread change in one dialog, once (ADR 074). Asked after a
 * successful sync, never during a workout: then it waits until the workout ends
 * and its summary, or any other window, is closed.
 */
export function PlanChangedDialog({ isTraining }: { isTraining: boolean }) {
  const goToTab = useGoToTab();
  const { api } = useSession().session;
  const { engine, state } = useSync();
  const [notices, setNotices] = useState<CoachNotice[]>([]);
  const [shown, setShown] = useState(false);
  const lastSegment = (useSegments() as string[]).at(-1) ?? "";
  const covered = useAnyWindowOpen() || WINDOW_SCREENS.includes(lastSegment);
  // Closed here, so not shown again before the next start.
  const closed = useRef(new Set<string>());
  // Read with a button; the server still lists them when marking them read failed.
  const read = useRef(new Set<string>());
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!state.lastSuccessAt) return;
    let current = true;
    api.get("/api/coach/me").then(
      (res) => {
        const me = (res as { data: CoachMe }).data;
        if (!current) return;
        setIsCoach(me.isCoach);
        if (isTraining) return;
        const missed = me.notices.filter((n) => read.current.has(n.id)).map((n) => n.id);
        if (missed.length > 0) markSeen(api, missed);
        const unread = me.notices.filter((n) => !closed.current.has(n.id));
        setNotices(unread); // none: closed on another device
        // A change sent after the last pull: bring its plan too. Only for new ones, or every sync would ask for the next.
        const isNew = unread.some((n) => !seen.current.has(n.id));
        unread.forEach((n) => seen.current.add(n.id));
        if (isNew) engine?.requestSync("manual");
      },
      () => undefined, // asked again after the next sync
    );
    return () => {
      current = false;
    };
  }, [api, engine, isTraining, state.lastSuccessAt]);

  // Logout: the next account is not a coach until the server says so.
  useEffect(() => () => setIsCoach(false), []);

  /** A tap outside may be an accident, and there is no way back to a read change: it only hides until the next start. */
  const hide = () => {
    notices.forEach((n) => closed.current.add(n.id));
    setNotices([]);
  };
  const close = () => {
    const ids = notices.map((n) => n.id);
    ids.forEach((id) => read.current.add(id));
    hide();
    markSeen(api, ids);
  };

  // Asked again after the workout, so the old answer cannot open in the same moment as the summary.
  if (isTraining && notices.length > 0) setNotices([]);
  const canShow = notices.length > 0 && !isTraining && (shown || !covered); // once open, it is the window itself
  if (canShow !== shown) setShown(canShow);
  if (!canShow) return null;
  return (
    <Modal isOpen onClose={hide} title="Trener zmienił Twój plan" subtitle={notices[0]!.coachName}>
      <ScrollView style={styles.list} contentContainerStyle={styles.sections}>
        {notices.map((n) => (
          <NoticeBody key={n.id} text={noticeText(n)} />
        ))}
      </ScrollView>
      <View style={styles.buttons}>
        <Button testID="coach-ok" onPress={close}>
          OK
        </Button>
        <Button
          testID="coach-open-plan"
          variant="secondary"
          onPress={() => {
            close();
            goToTab("plans");
          }}
        >
          Zobacz plan
        </Button>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 380 },
  sections: { gap: 20 },
  buttons: { gap: 10, marginTop: 20 },
});
