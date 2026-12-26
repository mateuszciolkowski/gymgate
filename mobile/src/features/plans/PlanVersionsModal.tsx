import Storage from "expo-sqlite/kv-store";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { getPlan, listPlanWorkouts } from "@/db/repositories";
import type { Db } from "@/db/types";
import { diffVersions, type PlanChange } from "@/domain/planHistory";
import { planVersionViews, setCountLabel, versionRangeLabel, versionSummaries, workoutCountLabel, type PlanVersionView } from "@/domain/planVersion";
import { useDb, useDbQuery, useSession } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Modal } from "@/ui";
import { HISTORY_OFFLINE_TEXT, loadPlanHistory, type PlanHistory } from "./planHistoryData";

const SIGN: Record<PlanChange["type"], string> = { added: "+", removed: "−", moved: "↕", name: "✎", shortName: "✎", public: "◉" };

function describeChange(c: PlanChange): string {
  switch (c.type) {
    case "added":
    case "removed":
      return c.name;
    case "moved":
      return `${c.name}: pozycja ${c.from} → ${c.to}`;
    case "name":
      return `Nazwa: „${c.from}” → „${c.to}”`;
    case "shortName":
      return `Skrót: ${c.from ? `„${c.from}”` : "brak"} → ${c.to ? `„${c.to}”` : "brak"}`;
    case "public":
      return c.to ? "Plan stał się publiczny" : "Plan stał się prywatny";
  }
}

const formatDay = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });

type Screen = { kind: "list" } | { kind: "detail"; version: number } | { kind: "changes" };

/**
 * "Wersje" of a plan (ADR 052): the list of versions (current first) -> a version's detail (exercises, results,
 * workouts) -> "Historia zmian" (what changed between versions). Back returns one step. Read from the phone so unsent
 * workouts show too (PWA PlanVersionsModal).
 */
export function PlanVersionsModal({ planId, onClose }: { planId: string; onClose: () => void }) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const { session } = useSession();
  const { userId } = useDb();
  const [history, setHistory] = useState<PlanHistory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<Screen>({ kind: "list" });
  const router = useRouter();
  const plan = useDbQuery(useCallback((db: Db) => getPlan(db, planId), [planId]));
  const planWorkouts = useDbQuery(useCallback((db: Db) => listPlanWorkouts(db, planId), [planId]));

  useEffect(() => {
    let cancelled = false;
    loadPlanHistory(session.api, Storage, userId, planId)
      .then((h) => !cancelled && setHistory(h))
      .catch((e: unknown) => !cancelled && setError(e instanceof Error ? e.message : "Błąd"));
    return () => {
      cancelled = true;
    };
  }, [session, userId, planId]);

  const versions = useMemo(() => (history && plan ? planVersionViews(history.versions, plan, planWorkouts) : undefined), [history, plan, planWorkouts]);
  const summaries = useMemo(() => (versions ? versionSummaries(versions) : []), [versions]);
  const changeColor: Record<PlanChange["type"], string> = { added: c.success, removed: c.error, moved: c.a1, name: c.textSub, shortName: c.textSub, public: c.textSub };

  const detail: PlanVersionView | undefined = view.kind === "detail" ? versions?.find((v) => v.version === view.version) : undefined;
  const summary = detail ? summaries.find((s) => s.version === detail.version) : undefined;
  const title = view.kind === "changes" ? "Historia zmian" : detail ? `Wersja ${detail.version}` : "Wersje planu";
  const subtitle = view.kind === "changes" ? "Co zmieniło się między wersjami" : detail ? undefined : "Dotknij wersji, żeby zobaczyć szczegóły";
  const cardStyle = { backgroundColor: c.surface2, borderColor: c.border };

  const changesOf = (ver: PlanVersionView) => {
    const older = (versions ?? []).filter((v) => v.version < ver.version).sort((x, y) => y.version - x.version)[0];
    return older ? diffVersions(older, ver) : null;
  };

  const back = (
    <Pressable accessibilityRole="button" testID="plan-versions-back" onPress={() => setView({ kind: "list" })} style={styles.link}>
      <Text style={[styles.linkText, { color: c.a1 }]}>‹ Wersje</Text>
    </Pressable>
  );

  return (
    <Modal isOpen onClose={onClose} title={title} {...(subtitle ? { subtitle } : {})}>
      <ScrollView style={styles.scroll} testID="plan-history">
        {error ? <Text style={[styles.note, { color: c.error }]}>{error}</Text> : null}
        {!error && !versions ? <Text style={[styles.note, { color: c.textMuted }]}>Wczytywanie…</Text> : null}
        {history?.cached ? (
          <Text testID="plan-history-offline" style={[styles.note, { color: c.textMuted, marginBottom: 10 }]}>
            {HISTORY_OFFLINE_TEXT}
          </Text>
        ) : null}

        {versions && view.kind === "list" ? (
          <>
            {summaries.map((s) => (
              <Pressable
                key={s.version}
                accessibilityRole="button"
                testID={`plan-version-${s.version}`}
                onPress={() => setView({ kind: "detail", version: s.version })}
                style={[styles.card, cardStyle, s.isCurrent ? { borderColor: c.a1 } : null]}
              >
                <View style={styles.head}>
                  <Text style={[styles.version, display(700), { color: c.text }]}>
                    Wersja {s.version}
                    {s.isCurrent ? <Text style={[styles.current, { color: c.a1 }]}>{"  "}Bieżąca</Text> : null}
                  </Text>
                  <Text style={{ color: c.textMuted }}>›</Text>
                </View>
                <Text style={[styles.change, { color: c.textSub, marginTop: 4 }]}>{versionRangeLabel(s.from, s.to, formatDay)}</Text>
                <Text style={[styles.change, { color: c.textMuted }]}>{workoutCountLabel(s.workoutCount)}</Text>
              </Pressable>
            ))}
            {summaries.length > 1 ? (
              <Pressable accessibilityRole="button" testID="plan-changes-open" onPress={() => setView({ kind: "changes" })} style={styles.link}>
                <Text style={[styles.linkText, { color: c.a1 }]}>Historia zmian ›</Text>
              </Pressable>
            ) : null}
          </>
        ) : null}

        {versions && view.kind === "changes" ? (
          <>
            {back}
            {summaries.map((s) => {
              const ver = versions.find((v) => v.version === s.version)!;
              const changes = changesOf(ver);
              return (
                <View key={s.version} style={[styles.card, cardStyle]}>
                  <Text style={[styles.version, display(700), { color: c.text, marginBottom: 8 }]}>
                    Wersja {s.version}
                    {s.isCurrent ? <Text style={[styles.current, { color: c.a1 }]}>{"  "}Bieżąca</Text> : null}
                  </Text>
                  <View style={styles.changes}>
                    {changes === null ? (
                      <Text style={[styles.change, { color: c.textMuted }]}>Wersja początkowa, bez zmian do pokazania</Text>
                    ) : changes.length === 0 ? (
                      <Text style={[styles.change, { color: c.textMuted }]}>Bez zmian w ćwiczeniach i nazwie</Text>
                    ) : (
                      changes.map((ch, idx) => (
                        <View key={idx} style={styles.changeRow}>
                          <Text style={[styles.sign, { color: changeColor[ch.type] }]}>{SIGN[ch.type]}</Text>
                          <Text style={[styles.change, styles.flex, { color: c.text }]}>{describeChange(ch)}</Text>
                        </View>
                      ))
                    )}
                  </View>
                </View>
              );
            })}
          </>
        ) : null}

        {versions && view.kind === "detail" && detail && summary ? (
          <>
            {back}
            <Text style={[styles.change, { color: c.textSub, marginBottom: 12 }]}>
              {summary.isCurrent ? <Text style={{ color: c.a1, fontFamily: fonts.dmSans[700] }}>Bieżąca · </Text> : null}
              {versionRangeLabel(summary.from, summary.to, formatDay)}
            </Text>
            <View style={[styles.card, cardStyle]}>
              <Text style={[styles.change, { color: c.textMuted, fontFamily: fonts.dmSans[700] }]}>Wyniki</Text>
              <Text style={[styles.change, { color: c.text }]}>{workoutCountLabel(summary.workoutCount)}</Text>
              {summary.workoutCount > 0 ? (
                <>
                  <Text style={[styles.change, { color: c.text }]}>{setCountLabel(summary.setCount)} łącznie</Text>
                  <Text style={[styles.change, { color: c.textSub }]}>Ostatni trening: {formatDay(summary.lastWorkoutDate!)}</Text>
                </>
              ) : null}
            </View>
            <View style={[styles.card, cardStyle]}>
              <Text style={[styles.change, { color: c.textMuted, fontFamily: fonts.dmSans[700] }]}>Ćwiczenia ({detail.exercises.length})</Text>
              {detail.exercises.map((e, n) => (
                <Text key={e.exerciseId} style={[styles.change, { color: c.text }]}>
                  {n + 1}. {e.name}
                </Text>
              ))}
            </View>
            <View style={[styles.card, cardStyle]}>
              <Text style={[styles.change, { color: c.textMuted, fontFamily: fonts.dmSans[700] }]}>Treningi na tej wersji ({detail.workouts.length})</Text>
              {detail.workouts.length === 0 ? <Text style={[styles.change, { color: c.textMuted }]}>Brak treningów</Text> : null}
              {detail.workouts.map((w) => (
                <Pressable
                  key={w.id}
                  accessibilityRole="button"
                  testID={`plan-history-workout-${w.id}`}
                  onPress={() => {
                    onClose();
                    router.push({ pathname: "/workout/[id]", params: { id: w.id } });
                  }}
                  style={styles.workoutRow}
                >
                  <Text style={[styles.change, styles.flex, { color: c.text }]}>{w.workoutName ?? "Trening"}</Text>
                  <Text style={[styles.change, { color: c.textMuted }]}>
                    {formatDay(w.workoutDate)} · {setCountLabel(w.setCount)}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable accessibilityRole="button" testID="plan-changes-open" onPress={() => setView({ kind: "changes" })} style={styles.link}>
              <Text style={[styles.linkText, { color: c.a1 }]}>Co się zmieniło ›</Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 460 },
  flex: { flex: 1 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  card: { borderRadius: 12, borderWidth: 1, padding: 14, marginBottom: 10, gap: 2 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  version: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 22 },
  current: { fontFamily: fonts.dmSans[700], fontSize: 12 },
  link: { minHeight: 44, justifyContent: "center" },
  linkText: { fontFamily: fonts.dmSans[700], fontSize: 14 },
  changes: { gap: 4 },
  changeRow: { flexDirection: "row", gap: 8 },
  sign: { width: 12, textAlign: "center", fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19.5 },
  change: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  workoutRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8, paddingVertical: 8, minHeight: 36 },
});
