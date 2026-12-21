import Storage from "expo-sqlite/kv-store";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { fmtDate } from "@/domain/formatters";
import { dayTitle, editSteps, programVersion, programVersionHistory, type ExerciseChange } from "@/domain/planDays";
import type { WorkoutPlan } from "@/domain/types";
import type { WorkoutPlanVersion } from "@/domain/types/workout";
import { useDb, useSession } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Modal } from "@/ui";
import { HISTORY_OFFLINE_TEXT, loadPlanHistory } from "./planHistoryData";

interface Loaded {
  byDay: Record<string, WorkoutPlanVersion[]>;
  cached: boolean;
}

/** Loads the history of every given day (offline copies allowed); the first failure is the error shown. */
function useDayHistories(dayIds: readonly string[]) {
  const { session } = useSession();
  const { userId } = useDb();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = dayIds.join();
  useEffect(() => {
    let cancelled = false;
    Promise.all(key.split(",").map((id) => loadPlanHistory(session.api, Storage, userId, id).then((h) => [id, h] as const)))
      .then((all) => !cancelled && setLoaded({ byDay: Object.fromEntries(all.map(([id, h]) => [id, h.versions])), cached: all.some(([, h]) => h.cached) }))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Błąd"));
    return () => {
      cancelled = true;
    };
  }, [session, userId, key]);
  return { loaded, error };
}

function Status({ loaded, error }: { loaded: Loaded | null; error: string | null }) {
  const c = useTheme().theme.colors;
  if (error) return <Text style={[styles.note, { color: c.error }]}>{error}</Text>;
  if (!loaded) return <Text style={[styles.note, { color: c.textMuted }]}>Ładowanie…</Text>;
  return loaded.cached ? (
    <Text testID="plan-history-offline" style={[styles.note, { color: c.textMuted, marginBottom: 10 }]}>
      {HISTORY_OFFLINE_TEXT}
    </Text>
  ) : null;
}

/** "+ name", "− name", "Zmieniona kolejność" lines of one change. */
function ChangeLines({ change }: { change: ExerciseChange }) {
  const c = useTheme().theme.colors;
  return (
    <>
      {change.added.map((n) => (
        <Text key={`+${n}`} style={[styles.line, { color: "#22c55e" }]}>
          + {n}
        </Text>
      ))}
      {change.removed.map((n) => (
        <Text key={`-${n}`} style={[styles.line, { color: c.error }]}>
          − {n}
        </Text>
      ))}
      {change.reordered ? <Text style={[styles.line, { color: c.a1 }]}>Zmieniona kolejność</Text> : null}
    </>
  );
}

/** "Wersje planu" of a plan with days (ADR 069): versions newest first, each expands to every day's exercises and its change. */
export function ProgramVersionsModal({ days, onClose }: { days: WorkoutPlan[]; onClose: () => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { loaded, error } = useDayHistories(days.map((d) => d.id));
  const [open, setOpen] = useState<number | null>(null);
  const current = programVersion(days);
  const versions = useMemo(
    () => (loaded ? programVersionHistory(days.map((d) => ({ id: d.id, title: dayTitle(d) })), loaded.byDay) : []),
    [loaded, days],
  );
  const cardStyle = { backgroundColor: c.surface2, borderColor: c.border };
  return (
    <Modal isOpen onClose={onClose} title="Wersje planu" subtitle="Dotknij wersji, by zobaczyć ćwiczenia dni">
      <ScrollView style={styles.scroll} testID="program-versions-list">
        <Status loaded={loaded} error={error} />
        {versions.map((v) => (
          <View key={v.version} style={[styles.card, cardStyle, v.version === current ? { borderColor: c.a1 } : null]}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open === v.version }}
              testID={`program-version-${v.version}`}
              onPress={() => setOpen(open === v.version ? null : v.version)}
              style={styles.head}
            >
              <Text style={[styles.version, display(700), { color: c.text }]}>
                Wersja {v.version}
                {v.version === current ? <Text style={[styles.current, { color: c.a1 }]}>{"  "}Bieżąca</Text> : null}
              </Text>
              <Text style={{ color: c.textMuted }}>{open === v.version ? "⌃" : "›"}</Text>
            </Pressable>
            {open === v.version
              ? v.days.map((d) => (
                  <View key={d.id} testID={`program-version-${v.version}-day-${d.id}`} style={styles.day}>
                    <Text style={[styles.line, { color: c.text, fontFamily: fonts.dmSans[700] }]}>{d.title}</Text>
                    {d.exercises === null ? (
                      <Text style={[styles.line, { color: c.textMuted }]}>Brak tego dnia w tej wersji</Text>
                    ) : (
                      d.exercises.map((name, n) => (
                        <Text key={`${n}-${name}`} style={[styles.line, { color: c.textSub }]}>
                          {n + 1}. {name}
                        </Text>
                      ))
                    )}
                    {d.change ? <ChangeLines change={d.change} /> : null}
                  </View>
                ))
              : null}
          </View>
        ))}
      </ScrollView>
    </Modal>
  );
}

/** "Historia dnia" (ADR 069): what changed in the day inside its current version, newest first. */
export function DayHistoryModal({ day, onClose }: { day: WorkoutPlan; onClose: () => void }) {
  const c = useTheme().theme.colors;
  const { loaded, error } = useDayHistories([day.id]);
  const version = day.currentVersion ?? 1;
  const edits = loaded?.byDay[day.id]?.find((v) => v.version === version)?.edits ?? [];
  const steps = editSteps(edits);
  return (
    <Modal isOpen onClose={onClose} title={`Historia dnia – ${dayTitle(day)} (wersja ${version})`}>
      <ScrollView style={styles.scroll} testID="program-day-history">
        <Status loaded={loaded} error={error} />
        {loaded && steps.length === 0 ? <Text style={[styles.note, { color: c.textMuted }]}>Brak zmian w tej wersji</Text> : null}
        {loaded
          ? steps.map((s, n) => (
              <View key={`${s.at}-${n}`} style={[styles.card, { backgroundColor: c.surface2, borderColor: c.border }]}>
                <Text style={[styles.line, { color: c.textMuted, fontFamily: fonts.dmSans[700] }]}>{fmtDate(s.at)}</Text>
                <ChangeLines change={s} />
              </View>
            ))
          : null}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 460 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  card: { borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 4, marginBottom: 10, gap: 2 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 44 },
  version: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 22 },
  current: { fontFamily: fonts.dmSans[700], fontSize: 12 },
  day: { gap: 2, paddingVertical: 8 },
  line: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
});
