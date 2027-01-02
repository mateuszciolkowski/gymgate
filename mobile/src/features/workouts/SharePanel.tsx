import { useEffect, useRef, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { HttpError } from "@/api/errors";
import { WEB_URL } from "@/api/config";
import { shareCard, type ShareWorkout } from "@/domain/shareCard";
import { computeWorkoutSummary, summaryRecords, type WorkoutSummary } from "@/domain/workoutSummary";
import type { Workout } from "@/domain/types";
import { listWorkouts } from "@/db/repositories";
import { useDb, useSession } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, Modal, showToast } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { messageOf } from "./gymPhotoApi";
import { readRecordPlace } from "./machineContext";
import { ShareCard, type ShareCardHandle } from "./ShareCard";

type Answer = { data: { token: string } | null };
const linkOf = (answer: Answer) => (answer.data ? `${WEB_URL}/trening/${answer.data.token}` : null);

/** Right after finishing, or offline, the server may not have the workout yet. */
const errorText = (error: unknown) =>
  error instanceof HttpError && (error.status === 404 || error.status === 400) ? "Ten trening jeszcze się zapisuje. Spróbuj za chwilę." : messageOf(error);

/** "Udostępnij": the picture, seen before it is sent (ADR 160), or a link (#661, ADR 156, PWA SharePanel). The link is made on a tap and can be switched off here at any time; only the link needs the internet. */
export function SharePanel({ workoutId, workout, summary }: { workoutId: string; workout: ShareWorkout; summary: WorkoutSummary }) {
  const { api } = useSession().session;
  const { theme } = useTheme();
  const c = theme.colors;
  const picture = useRef<ShareCardHandle>(null);
  const [link, setLink] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const url = `/api/shares/workouts/${workoutId}`;

  useEffect(() => {
    let current = true;
    // Without an answer the panel offers to make a link; making it again returns the same one.
    api.get<Answer>(url).then((a) => current && setLink(linkOf(a)), () => undefined);
    return () => {
      current = false;
    };
  }, [api, url]);

  const run = async (work: () => Promise<unknown>, message = errorText) => {
    setBusy(true);
    try {
      await work();
    } catch (error) {
      showToast(message(error));
    }
    setBusy(false);
  };
  const box = [styles.box, { backgroundColor: c.surface2 }];
  const title = [styles.title, { color: c.text }];
  const text = [styles.text, { color: c.textSub }];
  return (
    <View testID="share-panel" style={styles.panel}>
      <View style={box}>
        <Text accessibilityRole="header" style={title}>Zdjęcie</Text>
        <Text style={text}>Wszystkie serie i ciężary. Bez imienia i siłowni.</Text>
        <ShareCard ref={picture} picture={shareCard(workout, summary)} date={workout.date} />
        <View style={styles.buttons}>
          <Button fullWidth testID="share-picture" disabled={busy} onPress={() => void run(async () => picture.current?.share(), () => "Nie udało się udostępnić treningu")}>
            Wyślij zdjęcie
          </Button>
        </View>
      </View>
      <View style={box}>
        <Text accessibilityRole="header" style={title}>Link</Text>
        <Text style={text}>Każdy, kto go ma, zobaczy Twoje imię, ćwiczenia, ciężary i rekordy. Bez siłowni i notatek.</Text>
        {link ? <Text testID="share-link" selectable style={[styles.link, { color: c.text }]}>{link}</Text> : null}
        <View style={styles.buttons}>
          {link ? (
            <>
              <Button fullWidth variant="secondary" testID="share-link-send" disabled={busy} onPress={() => void run(() => Share.share({ message: link }), () => "Nie udało się wysłać. Skopiuj link ręcznie.")}>
                Wyślij link
              </Button>
              <Button
                fullWidth
                variant="secondary"
                testID="share-link-off"
                disabled={busy}
                onPress={() => void run(async () => { await api.delete(url); setLink(null); showToast("Link już nie działa"); })}
              >
                Wyłącz link
              </Button>
            </>
          ) : (
            <Button fullWidth variant="secondary" testID="share-link-create" disabled={busy} onPress={() => void run(async () => setLink(linkOf(await api.post<Answer>(url))))}>
              Utwórz link
            </Button>
          )}
        </View>
      </View>
    </View>
  );
}

/** "Udostępnij" under a finished workout: the place to come back to and switch the link off (ADR 156). */
export function ShareButton({ workout }: { workout: Workout }) {
  const { db } = useDb();
  const [summary, setSummary] = useState<WorkoutSummary | null>(null);
  const open = () => {
    const made = computeWorkoutSummary(workout.items, workout.durationSeconds ?? 0);
    const done = listWorkouts(db, { status: "COMPLETED" });
    made.comparisons = summaryRecords(made.exercises, workout, done, readRecordPlace(db, done));
    setSummary(made);
  };
  return (
    <>
      <Button fullWidth variant="secondary" testID="workout-share" style={styles.open} onPress={open}>
        Udostępnij
      </Button>
      <Modal isOpen={summary !== null} onClose={() => setSummary(null)} title="Udostępnij trening" scroll>
        {summary ? <SharePanel workoutId={workout.id} workout={{ name: workout.workoutName || "Trening", date: workout.workoutDate }} summary={summary} /> : null}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 12 },
  box: { borderRadius: 12, padding: 16 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 15 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20, marginTop: 4 },
  link: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19, marginTop: 8 },
  buttons: { gap: 10, marginTop: 12 },
  open: { marginTop: 12 },
});
