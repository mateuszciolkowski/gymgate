import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { gymLabel } from "@/domain/gymResults";
import { Pill } from "@/features/exercises/ExerciseCard";
import { useTheme } from "@/theme";

/**
 * Gym filter of the exercise screen (ADR 044; PWA GymDropdown): one pill with the current choice and a chevron that
 * opens a list right under it ("Wszystkie siłownie" plus one option per gym). `selected` null = all.
 */
export function GymDropdown({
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
  const [open, setOpen] = useState(false);
  const options: { key: string | null; label: string }[] = [
    { key: null, label: "Wszystkie siłownie" },
    ...gyms.map((g) => ({ key: g, label: gymLabel(g, names) })),
  ];
  const current = options.find((o) => o.key === selected) ?? options[0];
  return (
    <View style={styles.wrap}>
      <View style={styles.trigger}>
        <Pill testID={testID} label={current.label} icon active={open} onPress={() => setOpen((o) => !o)} />
      </View>
      {open ? (
        <View
          testID={`${testID}-list`}
          accessibilityRole="radiogroup"
          accessibilityLabel="Siłownia"
          style={[styles.list, { backgroundColor: c.surface, borderColor: c.border }]}
        >
          {options.map((o) => {
            const on = o.key === current.key;
            return (
              <Pressable
                key={o.key ?? "all"}
                testID={`${testID}-${o.key ?? "all"}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  onSelect(o.key);
                  setOpen(false);
                }}
                style={[styles.option, { backgroundColor: on ? c.surface2 : "transparent" }]}
              >
                <Text style={[styles.optionText, { color: on ? c.a2 : c.textSub }]}>{o.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "flex-start", maxWidth: "75%" },
  trigger: { flexDirection: "row" },
  list: { marginTop: 6, borderWidth: 1, borderRadius: 10, padding: 4, minWidth: 200 },
  option: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12, borderRadius: 8 },
  optionText: { fontSize: 14, fontWeight: "700" },
});
