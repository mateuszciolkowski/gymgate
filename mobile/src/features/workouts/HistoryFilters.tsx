import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import {
  activeFilterCount,
  EMPTY_HISTORY_FILTER,
  HISTORY_PERIODS,
  OPTIONS_SHOWN,
  visibleOptions,
  type HistoryFilter,
  type HistoryOption,
} from "@/domain/historyFilter";
import { cardShape, fonts, useTheme } from "@/theme";
import { FilterChip, TextField } from "@/ui";

interface Options {
  plans: HistoryOption[];
  exercises: HistoryOption[];
  gyms: HistoryOption[];
}

/** One group of the "Filtry" panel: tap a chip to pick it, tap it again to clear; a long list gets its own search. */
function Group({ title, items, value, onPick, testID }: { title: string; items: HistoryOption[]; value: string | null; onPick: (id: string | null) => void; testID: string }) {
  const { theme } = useTheme();
  const [query, setQuery] = useState("");
  if (items.length === 0) return null;
  const shown = visibleOptions(items, query, value);
  return (
    <View>
      <Text style={[styles.groupTitle, { color: theme.colors.textMuted }]}>{title}</Text>
      {items.length > OPTIONS_SHOWN ? (
        <TextField
          testID={`${testID}-search`}
          accessibilityLabel={`Szukaj: ${title.toLowerCase()}`}
          placeholder={`Szukaj (${items.length})`}
          value={query}
          onChangeText={setQuery}
          style={styles.groupSearch}
        />
      ) : null}
      <View style={styles.wrap}>
        {shown.length === 0 ? <Text style={[styles.none, { color: theme.colors.textMuted }]}>Nic nie pasuje</Text> : null}
        {shown.map((o) => (
          <FilterChip key={o.id} testID={`${testID}-${o.id}`} label={o.name} isActive={value === o.id} onPress={() => onPick(value === o.id ? null : o.id)} />
        ))}
      </View>
    </View>
  );
}

/**
 * Filters above the completed workouts on Historia → Treningi (ADR 063): one "Filtruj" button (with the count of set
 * filters) opens a panel with search, period, plan, exercise and gym. Same as the PWA's HistoryFilters.
 */
export function HistoryFilters({ filter, onChange, options }: { filter: HistoryFilter; onChange: (f: HistoryFilter) => void; options: Options }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const active = activeFilterCount(filter);
  const set = (patch: Partial<HistoryFilter>) => onChange({ ...filter, ...patch });

  const count = active + (filter.period !== "all" ? 1 : 0);
  return (
    <View style={styles.root} testID="history-filters">
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          testID="history-filters-toggle"
          onPress={() => setOpen((v) => !v)}
          style={[styles.toggle, { backgroundColor: count > 0 ? c.btnBg : c.surface2 }]}
        >
          <Text style={[styles.toggleText, { color: count > 0 ? c.onAccent : c.textSub }]}>Filtruj{count > 0 ? ` · ${count}` : ""}</Text>
        </Pressable>
        {count > 0 ? (
          <Pressable accessibilityRole="button" testID="history-clear" onPress={() => onChange(EMPTY_HISTORY_FILTER)}>
            <Text style={[styles.clear, { color: c.a1 }]}>Wyczyść</Text>
          </Pressable>
        ) : null}
      </View>
      {open ? (
        <View testID="history-filter-panel" style={[styles.panel, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}>
          <TextField
            testID="history-search"
            accessibilityLabel="Szukaj treningu"
            placeholder="Szukaj treningu"
            value={filter.query}
            onChangeText={(query) => set({ query })}
          />
          <View>
            <Text style={[styles.groupTitle, { color: c.textMuted }]}>Okres</Text>
            <View style={styles.wrap}>
              {HISTORY_PERIODS.map((p) => (
                <FilterChip key={p.id} testID={`history-period-${p.id}`} label={p.label} isActive={filter.period === p.id} onPress={() => set({ period: p.id })} />
              ))}
            </View>
          </View>
          <Group testID="history-plan" title="Plan" items={options.plans} value={filter.planId} onPick={(planId) => set({ planId })} />
          <Group testID="history-exercise" title="Ćwiczenie" items={options.exercises} value={filter.exerciseId} onPick={(exerciseId) => set({ exerciseId })} />
          {options.gyms.length > 1 ? <Group testID="history-gym" title="Siłownia" items={options.gyms} value={filter.gym} onPick={(gym) => set({ gym })} /> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, marginBottom: 12 },
  row: { flexDirection: "row", gap: 12, alignItems: "center" },
  toggle: { minHeight: 36, paddingHorizontal: 14, borderRadius: 999, justifyContent: "center" },
  toggleText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  panel: { borderWidth: 1, padding: 14, gap: 12 },
  groupTitle: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 6 },
  groupSearch: { marginBottom: 6 },
  none: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  clear: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
});
