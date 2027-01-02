import { StyleSheet, Text, View } from "react-native";
import { planSideChanges, savedAtLabel, type PlanSideChange } from "@/domain/planChanged";
import type { PlanDraft } from "@/domain/planDraft";
import type { WorkoutPlan } from "@/domain/types";
import { fonts, useTheme } from "@/theme";
import { Button, Modal } from "@/ui";
import { draftWithAlternatives } from "./draftStore";

interface PlanChangedModalProps {
  /** The day (or one-day plan) as it is now; null keeps the window closed. */
  now: WorkoutPlan | null;
  /** As it was when the edit started; both lists say what changed since. */
  base: WorkoutPlan | null | undefined;
  mine: PlanDraft;
  onLoadNew: () => void;
  onSaveMine: () => void;
  /** Back to the edit, nothing saved or lost. */
  onClose: () => void;
}

const SIGN_WORD = { "+": "Dodane: ", "−": "Usunięte: ", "↕": "", "✎": "" };
const SHOWN = 4;

const side = (d: PlanDraft) => ({ ...d, items: d.items.map((i) => ({ ...i, alternativeIds: (i.alternatives ?? []).map((a) => a.id), supersetGroup: i.supersetGroup ?? null })) });

function Version({ title, when, changes, action, testID, onPick }: { title: string; when: string; changes: PlanSideChange[]; action: string; testID: string; onPick: () => void }) {
  const c = useTheme().theme.colors;
  const color = { "+": c.success, "−": c.error, "↕": c.textSub, "✎": c.textSub };
  const shown = changes.length > SHOWN + 1 ? changes.slice(0, SHOWN) : changes;
  return (
    <View style={[styles.version, { backgroundColor: c.surface2, borderColor: c.border }]}>
      <View style={styles.head}>
        <Text style={[styles.title, { color: c.text }]}>{title}</Text>
        <Text style={[styles.when, { color: c.textMuted }]}>{when}</Text>
      </View>
      <View style={styles.list}>
        {shown.map((change) => (
          <View key={change.sign + change.text} accessible accessibilityLabel={SIGN_WORD[change.sign] + change.text} style={styles.row}>
            <Text style={[styles.sign, { color: color[change.sign] }]}>{change.sign}</Text>
            <Text style={[styles.text, { color: c.textSub }]}>{change.text}</Text>
          </View>
        ))}
        {shown.length < changes.length && <Text style={[styles.more, { color: c.textSub }]}>i jeszcze {changes.length - shown.length}</Text>}
        {changes.length === 0 && <Text style={[styles.message, { color: c.textSub }]}>Bez zmian</Text>}
      </View>
      <Button variant="secondary" testID={testID} onPress={onPick}>
        {action}
      </Button>
    </View>
  );
}

/** Saving a plan day somebody changed since the edit started: what each version changed, and which one stays (ADR 182). */
export function PlanChangedModal({ now, base, mine, onLoadNew, onSaveMine, onClose }: PlanChangedModalProps) {
  const { theme } = useTheme();
  if (!now) return null;
  const from = side(draftWithAlternatives(base ?? now));
  return (
    <Modal isOpen onClose={onClose} title="Którą wersję zostawić?" maxWidth="sm" scroll>
      <Text style={[styles.message, { color: theme.colors.textSub }]}>
        Podczas Twojej edycji „{now.dayName || now.name}” zmienił trener albo Ty na innym urządzeniu. Zostanie jedna wersja, druga przepadnie.
      </Text>
      <View style={styles.versions}>
        <Version title="Nowa wersja" when={savedAtLabel(now.updatedAt, new Date())} changes={planSideChanges(from, side(draftWithAlternatives(now)))} action="Weź nową" testID="plan-changed-load" onPick={onLoadNew} />
        <Version title="Twoja wersja" when="niezapisana" changes={planSideChanges(from, side(mine))} action="Zapisz moją" testID="plan-changed-mine" onPick={onSaveMine} />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  message: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  versions: { gap: 12, marginTop: 16 },
  version: { borderRadius: 16, borderWidth: 1, padding: 16 },
  head: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 16 },
  when: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  list: { gap: 4, marginTop: 8, marginBottom: 16 },
  row: { flexDirection: "row", gap: 8 },
  sign: { width: 16, textAlign: "center", fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  text: { flex: 1, fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  more: { paddingLeft: 24, fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
});
