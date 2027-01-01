import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { noticeText, type CoachMe } from "@/domain/coachNotice";
import { useSession, useSync } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button } from "@/ui";
import { setCoachNews, setIsCoach, setSettingsNews, useCoachNotices } from "./coachStore";
import { NoticeBody } from "./NoticeBody";

/**
 * The coach's changes the trainee has not accepted yet (ADR 074, 079; PWA useCoachNotices). Plans and, apart, settings (ADR 174). They are already changed;
 * accepting means "seen". Runs in the app's shell, asks after a successful sync, and never brings a plan during a workout.
 */
export function useCoachNews(isTraining: boolean): void {
  const { api } = useSession().session;
  const { engine, state } = useSync();
  // The server still lists an accepted one when telling it failed.
  const accepted = useRef(new Set<string>());
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (!state.lastSuccessAt) return;
    let current = true;
    const markSeen = (ids: string[]) => void api.post("/api/coach/notices/seen", { ids }).catch(() => undefined);
    api.get("/api/coach/me").then(
      (res) => {
        const me = (res as { data: CoachMe }).data;
        if (!current) return;
        setIsCoach(me.isCoach);
        if (isTraining) return;
        const settings = me.settingsNotices ?? [];
        const missed = [...me.notices, ...settings].filter((n) => accepted.current.has(n.id)).map((n) => n.id);
        if (missed.length > 0) markSeen(missed);
        const isUnread = (n: { id: string }) => !accepted.current.has(n.id); // none: accepted on another device
        const accept = (ids: string[]) => {
          ids.forEach((id) => accepted.current.add(id));
          markSeen(ids);
        };
        const unread = me.notices.filter(isUnread);
        setCoachNews(unread, () => {
          setCoachNews([]);
          accept(unread.map((n) => n.id));
        });
        const unreadSettings = settings.filter(isUnread);
        setSettingsNews(unreadSettings, () => {
          setSettingsNews([]);
          accept(unreadSettings.map((n) => n.id));
        });
        // A change sent after the last pull: bring it too. Only for new ones, or every sync would ask for the next.
        const shown = [...unread, ...unreadSettings];
        const isNew = shown.some((n) => !seen.current.has(n.id));
        shown.forEach((n) => seen.current.add(n.id));
        if (isNew) engine?.requestSync("manual");
      },
      () => undefined, // asked again after the next sync
    );
    return () => {
      current = false;
    };
  }, [api, engine, isTraining, state.lastSuccessAt]);

  // Logout: the next account has no coach and is none until the server says so.
  useEffect(
    () => () => {
      setIsCoach(false);
      setCoachNews([]);
      setSettingsNews([]);
    },
    [],
  );
}

/** "Twój plan się zmienił" on Start (PWA PlanChangedCard): small, and what changed opens on demand. */
export function PlanChangedCard() {
  const c = useTheme().theme.colors;
  const { notices, accept } = useCoachNotices();
  const [isOpen, setIsOpen] = useState(false);
  if (notices.length === 0) return null;
  return (
    <View testID="coach-change" style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
      <View>
        <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
          Twój plan się zmienił
        </Text>
        <Text style={[styles.coach, { color: c.textSub }]}>{notices[0]!.coachName}</Text>
      </View>
      {isOpen ? notices.map((n) => <NoticeBody key={n.id} text={noticeText(n)} />) : null}
      <View style={styles.buttons}>
        <View style={styles.button}>
          <Button testID="coach-changes" variant="secondary" fullWidth onPress={() => setIsOpen(!isOpen)}>
            {isOpen ? "Zwiń" : "Zobacz zmiany"}
          </Button>
        </View>
        <View style={styles.button}>
          <Button testID="coach-accept-change" fullWidth onPress={accept}>
            Akceptuj
          </Button>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 14, marginBottom: 24 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 22.5 },
  coach: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  buttons: { flexDirection: "row", gap: 10 },
  button: { flex: 1 },
});
