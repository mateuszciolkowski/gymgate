import { Pressable, StyleSheet, Text, View } from "react-native";
import { gymLabel } from "@/domain/gymResults";
import { Icon } from "@/ui";
import { fonts, useTheme } from "@/theme";

type Option = { key: string | null; label: string };

function useOptions(gyms: string[], names: Record<string, string>, selected: string | null) {
  const options: Option[] = [{ key: null, label: "Wszystkie siłownie" }, ...gyms.map((g) => ({ key: g, label: gymLabel(g, names) }))];
  return { options, current: options.find((o) => o.key === selected) ?? options[0]! };
}

/**
 * Gym filter of the exercise screen (ADR 044, compact since #381; PWA GymDropdown), part 1: a small pill with the
 * current choice ("Wszystkie" or the gym name, truncated) and a chevron, sitting in the row of the section tabs. Since
 * #400 it is narrow and dressed like the tab strip of the theme (pill, boxed or underline); the row stretches it to the
 * strip's height.
 * The open state lives in the screen, because the list (part 2, `GymDropdownList`) opens under the whole row.
 */
export function GymDropdown({
  gyms,
  names,
  selected,
  open,
  onToggle,
  testID = "gym-filter",
  wide = false,
}: {
  gyms: string[];
  names: Record<string, string>;
  selected: string | null;
  open: boolean;
  onToggle: () => void;
  testID?: string;
  /** In a row of its own: room for the whole name. */
  wide?: boolean;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { current } = useOptions(gyms, names, selected);
  const look =
    theme.tabs === "underline"
      ? { borderBottomWidth: 2, borderRadius: 0, borderColor: open ? c.a1 : "transparent" }
      : theme.tabs === "boxed"
        ? { borderWidth: 1, borderRadius: theme.radii.sm, borderColor: open ? c.a1 : c.borderMed }
        : { backgroundColor: c.surface2, borderRadius: 8 };
  const color = open ? c.a2 : theme.tabs === "pill" ? c.textMuted : c.textSub;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`Siłownia: ${current.label}`}
      accessibilityState={{ expanded: open }}
      onPress={onToggle}
      style={[styles.trigger, look, wide && styles.wide]}
    >
      <Text numberOfLines={1} style={[styles.triggerText, { color }]}>
        {current.key === null ? "Wszystkie" : current.label}
      </Text>
      <Icon name="chevronDown" size={12} strokeWidth={2.5} color={color} />
    </Pressable>
  );
}

/** Part 2: the list under the tabs row ("Wszystkie siłownie" plus one option per gym); picking an option closes it. */
export function GymDropdownList({
  gyms,
  names,
  selected,
  onSelect,
  testID = "gym-filter",
}: {
  gyms: string[];
  names: Record<string, string>;
  selected: string | null;
  onSelect: (gym: string | null) => void;
  testID?: string;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { options, current } = useOptions(gyms, names, selected);
  return (
    <View testID={`${testID}-list`} accessibilityRole="radiogroup" accessibilityLabel="Siłownia" style={[styles.list, { backgroundColor: c.surface, borderColor: c.border }]}>
      {options.map((o) => {
        const on = o.key === current.key;
        return (
          <Pressable
            key={o.key ?? "all"}
            testID={`${testID}-${o.key ?? "all"}`}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onSelect(o.key)}
            style={[styles.option, { backgroundColor: on ? c.surface2 : "transparent" }]}
          >
            <Text style={[styles.optionText, { color: on ? c.a2 : c.textSub }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  trigger: { flexShrink: 0, maxWidth: 96, flexDirection: "row", alignItems: "center", gap: 4, paddingLeft: 8, paddingRight: 6 },
  wide: { maxWidth: "100%", minHeight: 32, paddingHorizontal: 12 },
  triggerText: { flexShrink: 1, fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  list: { alignSelf: "flex-end", marginBottom: 12, marginTop: -8, borderWidth: 1, borderRadius: 10, padding: 4, minWidth: 200 },
  option: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: 8 },
  optionText: { fontSize: 14, fontWeight: "700" },
});
