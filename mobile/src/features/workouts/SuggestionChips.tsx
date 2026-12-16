import { Pressable, StyleSheet, View } from "react-native";
import { ScaledText as Text } from "@/ui/ScaledText";
import type { DraftValues } from "@/domain/draftSet";
import type { SuggestedSet } from "@/domain/progression";
import { fonts, typeScale, pwaBarlow, tabularNums, useTheme } from "@/theme";
import { formatNumber } from "@/domain/numberFormat";
import { HIT_SLOP_Y } from "@/ui/touch";

const same = (a: DraftValues, b: DraftValues) => Number(a.weight) === Number(b.weight) && Number(a.reps) === Number(b.reps);
const label = (v: DraftValues) => `${formatNumber(v.weight)} kg × ${v.reps}`;

/** "Jak ostatnio" / "Sugerowane" above the new set (PWA SuggestionChips, ADR 020, #138); with the assistant on, both show only when it wants more than last time. */
export function SuggestionChips({
  last,
  suggested,
  current,
  showSuggested,
  onPick,
}: {
  last: DraftValues;
  /** Null when the assistant has nothing to add for this set (ADR 020). */
  suggested: SuggestedSet | null;
  /** Values in the open editor; null when there is none and a tap saves the set (#167). */
  current: DraftValues | null;
  /** Off by default (#138): then only "Jak ostatnio" is offered. */
  showSuggested: boolean;
  onPick: (values: DraftValues) => void;
}) {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const next = suggested && { weight: suggested.weight, reps: String(suggested.reps) };
  if (showSuggested && (!next || same(next, last))) return null;
  const options = [
    { key: "last", title: "Jak ostatnio", values: last },
    ...(showSuggested && next ? [{ key: "suggested", title: "Sugerowane", values: next }] : []),
  ];
  return (
    <View style={styles.row}>
      {options.map((o) => {
        const active = current !== null && same(o.values, current);
        return (
          <Pressable hitSlop={HIT_SLOP_Y}
            key={o.key}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            testID={`suggestion-${o.key}`}
            onPress={() => onPick(o.values)}
            style={[
              styles.chip,
              { backgroundColor: active ? c.surface : c.surface2, borderColor: active ? c.a1 : c.border, borderWidth: active ? 1.5 : 1 },
            ]}
          >
            <Text style={[styles.title, { color: o.key === "suggested" ? c.a2 : c.textMuted }]}>{o.title}</Text>
            <Text style={[styles.value, display(800), tabularNums, { color: c.text }]}>{label(o.values)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 8 },
  chip: { flex: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  title: { fontFamily: fonts.dmSans[700], fontSize: typeScale.label, lineHeight: 15 },
  value: { fontFamily: pwaBarlow[800], fontSize: 15, lineHeight: 21 },
});
