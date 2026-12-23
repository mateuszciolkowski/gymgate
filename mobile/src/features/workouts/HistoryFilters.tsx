import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  EMPTY_HISTORY_FILTER,
  filterChips,
  HISTORY_PERIODS,
  resultsLabel,
  searchOptions,
  type HistoryFilter,
  type historyOptions,
} from "@/domain/historyFilter";
import { fonts, useTheme } from "@/theme";
import { Button, Icon, Modal, SearchField } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

type Options = ReturnType<typeof historyOptions>;
type ListKey = "exerciseId" | "planId" | "gym";

/** From this many options a list gets its own search field. */
const SEARCH_FROM = 8;

interface Props {
  filter: HistoryFilter;
  onChange: (f: HistoryFilter) => void;
  options: Options;
  /** How many workouts pass the filter now. */
  found: number;
  /** Left side of the row: the first month of the list. */
  title: ReactNode;
  /** Beside the filter button (sorting). */
  children?: ReactNode;
}

/**
 * Filters of the completed workouts on Historia → Treningi (ADR 063, 078): the filter button opens one window with search, period
 * and a row per list (exercise, plan, gym); set filters are chips above the workouts, a tap removes one. Every choice
 * works at once. Same as the PWA's HistoryFilters.
 */
export function HistoryFilters({ filter, onChange, options, found, title, children }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  const chips = filterChips(filter, options);
  const clear = () => onChange(EMPTY_HISTORY_FILTER);

  return (
    <View style={styles.root} testID="history-filters">
      <View style={styles.row}>
        <View style={styles.title}>{title}</View>
        {children}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={chips.length > 0 ? `Filtruj, ustawione: ${chips.length}` : "Filtruj"}
          testID="history-filters-toggle"
          onPress={() => setOpen(true)}
          style={styles.toggle}
        >
          <Icon name="sortLines" size={21} strokeWidth={2.2} color={chips.length > 0 ? c.a2 : c.textSub} />
          {chips.length > 0 ? (
            <View style={[styles.badge, { backgroundColor: c.a1 }]}>
              <Text allowFontScaling={false} style={[styles.badgeText, { color: c.onAccent }]}>{chips.length}</Text>
            </View>
          ) : null}
        </Pressable>
      </View>
      {chips.length > 0 ? (
        <View style={styles.chips}>
          {chips.map((chip) => (
            <Pressable
              key={chip.key}
              hitSlop={HIT_SLOP_Y}
              accessibilityRole="button"
              accessibilityLabel={`Usuń filtr: ${chip.label}`}
              testID={`history-chip-${chip.key}`}
              onPress={() => onChange({ ...filter, [chip.key]: EMPTY_HISTORY_FILTER[chip.key] })}
              style={[styles.chip, { backgroundColor: c.surface, borderColor: c.a1 }]}
            >
              <Text numberOfLines={1} style={[styles.chipText, { color: c.a2 }]}>{chip.label}</Text>
              <Icon name="close" size={13} strokeWidth={2.5} color={c.a2} />
            </Pressable>
          ))}
          {chips.length > 1 ? (
            <Pressable hitSlop={HIT_SLOP_Y} accessibilityRole="button" testID="history-clear" onPress={clear} style={styles.clear}>
              <Text style={[styles.clearText, { color: c.textSub }]}>Wyczyść</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
      <FilterModal isOpen={open} onClose={() => setOpen(false)} filter={filter} onChange={onChange} options={options} found={found} canClear={chips.length > 0} onClear={clear} />
    </View>
  );
}

function FilterModal({ isOpen, onClose, filter, onChange, options, found, canClear, onClear }: {
  isOpen: boolean;
  onClose: () => void;
  filter: HistoryFilter;
  onChange: (f: HistoryFilter) => void;
  options: Options;
  found: number;
  canClear: boolean;
  onClear: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [list, setList] = useState<ListKey | null>(null);
  const [query, setQuery] = useState("");
  const lists = [
    { key: "exerciseId" as const, title: "Ćwiczenie", any: "Dowolne", items: options.exercises },
    { key: "planId" as const, title: "Plan", any: "Dowolny", items: options.plans },
    { key: "gym" as const, title: "Siłownia", any: "Dowolna", items: options.gyms.length > 1 ? options.gyms : [] },
  ].filter((l) => l.items.length > 0);
  const shown = lists.find((l) => l.key === list);
  const matching = shown ? searchOptions(shown.items, query) : [];
  const show = (key: ListKey | null) => {
    setQuery("");
    setList(key);
  };
  const close = () => {
    show(null);
    onClose();
  };
  const divider = (i: number) => (i > 0 ? { borderTopWidth: 1, borderTopColor: c.border } : null);

  return (
    <Modal isOpen={isOpen} onClose={close} title={shown?.title ?? "Filtruj treningi"} onBack={shown ? () => show(null) : undefined}>
      {shown ? (
        <View style={styles.list} testID="history-filter-list">
          {shown.items.length >= SEARCH_FROM ? (
            <SearchField testID="history-list-search" value={query} onChange={setQuery} placeholder="Szukaj" label={`Szukaj: ${shown.title.toLowerCase()}`} />
          ) : null}
          <ScrollView style={styles.shrink} keyboardShouldPersistTaps="handled">
            {[...(query.trim() ? [] : [{ id: null, name: shown.any }]), ...matching].map((o, i) => {
              const on = filter[shown.key] === o.id;
              return (
                <Pressable
                  key={o.id ?? ""}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  testID={`history-option-${o.id ?? "any"}`}
                  onPress={() => {
                    onChange({ ...filter, [shown.key]: o.id });
                    show(null);
                  }}
                  style={[styles.option, divider(i)]}
                >
                  <Text style={[styles.optionText, { color: on ? c.a2 : c.text }]}>{o.name}</Text>
                  {on ? <Icon name="check" size={18} color={c.a2} /> : null}
                </Pressable>
              );
            })}
            {query.trim() && matching.length === 0 ? <Text style={[styles.none, { color: c.textMuted }]}>Nic nie pasuje</Text> : null}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.panel} testID="history-filter-panel">
          <ScrollView style={styles.shrink} contentContainerStyle={styles.panelContent} keyboardShouldPersistTaps="handled">
            <SearchField testID="history-search" value={filter.query} onChange={(q) => onChange({ ...filter, query: q })} placeholder="Szukaj treningu" />
            <View>
              <Text accessibilityRole="header" style={[styles.groupTitle, { color: c.textSub }]}>Okres</Text>
              <View style={styles.periods}>
                {HISTORY_PERIODS.map((p) => {
                  const on = filter.period === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      testID={`history-period-${p.id}`}
                      onPress={() => onChange({ ...filter, period: p.id })}
                      style={[styles.period, { backgroundColor: c.surface2, borderColor: on ? c.a1 : c.border }]}
                    >
                      <Text style={[styles.periodText, { color: on ? c.a2 : c.textSub }]}>{p.label}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            {lists.length > 0 ? (
              <View style={[styles.lists, { backgroundColor: c.surface2, borderColor: c.border, borderRadius: theme.radii.md }]}>
                {lists.map((l, i) => {
                  const value = filter[l.key];
                  return (
                    <Pressable key={l.key} accessibilityRole="button" testID={`history-list-${l.key}`} onPress={() => show(l.key)} style={[styles.listRow, divider(i)]}>
                      <Text style={[styles.listTitle, { color: c.text }]}>{l.title}</Text>
                      <Text numberOfLines={1} style={[styles.listValue, { color: value === null ? c.textMuted : c.a2 }]}>
                        {value === null ? l.any : (l.items.find((o) => o.id === value)?.name ?? l.title)}
                      </Text>
                      <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />
                    </Pressable>
                  );
                })}
              </View>
            ) : null}
          </ScrollView>
          <View style={styles.actions}>
            <Button testID="history-filter-clear" variant="secondary" size="lg" disabled={!canClear} onPress={onClear} style={styles.clearButton}>Wyczyść</Button>
            <Button testID="history-filter-show" size="lg" disabled={found === 0} onPress={close} style={styles.showButton}>{resultsLabel(found)}</Button>
          </View>
        </View>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { marginBottom: 8, gap: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 4 },
  title: { flex: 1, minWidth: 0 },
  toggle: { width: 44, height: 44, marginRight: -10, alignItems: "center", justifyContent: "center" },
  badge: { position: "absolute", top: 2, right: 2, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4, alignItems: "center", justifyContent: "center" },
  badgeText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 15 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: { minHeight: 36, maxWidth: "100%", paddingLeft: 12, paddingRight: 10, borderRadius: 8, borderWidth: 1, flexDirection: "row", alignItems: "center", gap: 6 },
  chipText: { flexShrink: 1, fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  clear: { minHeight: 36, paddingHorizontal: 8, justifyContent: "center" },
  clearText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  shrink: { flexShrink: 1, flexGrow: 0 },
  panel: { flexShrink: 1, gap: 20 },
  panelContent: { gap: 20 },
  groupTitle: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18, marginBottom: 8 },
  periods: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  period: { flexBasis: "45%", flexGrow: 1, minHeight: 44, paddingHorizontal: 8, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  periodText: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  lists: { borderWidth: 1, overflow: "hidden" },
  listRow: { minHeight: 56, paddingLeft: 16, paddingRight: 12, flexDirection: "row", alignItems: "center", gap: 10 },
  listTitle: { fontFamily: fonts.dmSans[600], fontSize: 15, lineHeight: 22 },
  listValue: { flex: 1, textAlign: "right", fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: "row", gap: 10 },
  clearButton: { paddingHorizontal: 16 },
  showButton: { flex: 1, paddingHorizontal: 10 },
  list: { flexShrink: 1, gap: 8 },
  option: { minHeight: 52, paddingVertical: 8, paddingHorizontal: 4, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  optionText: { flexShrink: 1, fontFamily: fonts.dmSans[600], fontSize: 15, lineHeight: 21 },
  none: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18, textAlign: "center", paddingVertical: 24 },
});
