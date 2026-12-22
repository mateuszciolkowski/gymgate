import { useEffect, useRef, useState } from "react";
import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { noticeText, type CoachMe, type CoachNotice } from "@/domain/coachNotice";
import { useSession, useSync } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";

/**
 * "Trener zmienił Twój plan" (PWA PlanChangedDialog): every unread change in one dialog, once (ADR 074). Asked after a
 * successful sync, never during a workout: then it waits until the workout ends.
 */
export function PlanChangedDialog({ isTraining }: { isTraining: boolean }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { api } = useSession().session;
  const { engine, state } = useSync();
  const [notices, setNotices] = useState<CoachNotice[]>([]);
  // Closed here; the server may still list them when marking them read failed.
  const closed = useRef(new Set<string>());
  const seen = useRef(new Set<string>());

  useEffect(() => {
    if (isTraining || !state.lastSuccessAt) return;
    let current = true;
    api.get("/api/coach/me").then(
      (res) => {
        const unread = (res as { data: CoachMe }).data.notices.filter((n) => !closed.current.has(n.id));
        if (!current) return;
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

  const close = () => {
    const ids = notices.map((n) => n.id);
    ids.forEach((id) => closed.current.add(id));
    setNotices([]);
    api.post("/api/coach/notices/seen", { ids }).catch(() => undefined);
  };

  if (notices.length === 0 || isTraining) return null;
  return (
    <Modal isOpen onClose={close} title="Trener zmienił Twój plan" subtitle={notices[0]!.coachName}>
      <ScrollView style={styles.list} contentContainerStyle={styles.sections}>
        {notices.map((n) => {
          const { title, days, notes } = noticeText(n);
          return (
            <View key={n.id} style={styles.section}>
              <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
                {title}
              </Text>
              {days.map((d, i) => (
                <View key={i}>
                  {d.name ? <Text style={[styles.day, { color: c.textSub }]}>{d.name}</Text> : null}
                  {d.lines.map((line) => (
                    <Text key={line} style={[styles.line, { color: c.textSub }]}>
                      {line}
                    </Text>
                  ))}
                </View>
              ))}
              {notes.map((note) => (
                <Text key={note} style={[styles.line, { color: c.textSub }]}>
                  {note}
                </Text>
              ))}
            </View>
          );
        })}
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
            router.push("/plans");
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
  section: { gap: 10 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 22.5 },
  day: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  buttons: { gap: 10, marginTop: 20 },
});
