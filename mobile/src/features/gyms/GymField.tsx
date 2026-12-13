import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { Icon } from "@/ui";
import { GymPicker, type GymChoice } from "./GymPicker";

/** The gym in the workout forms: shows the chosen one and unfolds the picker in place, like the plan field. */
export function GymField({ value, onChange, testID }: { value: GymChoice; onChange: (choice: GymChoice) => void; testID: string }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const [open, setOpen] = useState(false);
  return (
    <View>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`Siłownia: ${value.gymName || "Bez siłowni"}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
        style={[styles.field, { backgroundColor: c.surface2, borderColor: open ? c.a1 : c.border }]}
      >
        <Text numberOfLines={1} style={[styles.text, { color: value.gymName ? c.text : c.textMuted }]}>
          {value.gymName || "Wybierz siłownię"}
        </Text>
        <View style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}>
          <Icon name="chevronDown" size={14} color={c.textMuted} />
        </View>
      </Pressable>
      {open ? (
        <GymPicker
          value={value}
          onPick={(choice) => {
            onChange(choice);
            setOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { minHeight: 46, paddingHorizontal: 14, paddingVertical: 12, borderRadius: 12, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  text: { flexShrink: 1, fontFamily: fonts.dmSans[400], fontSize: 14 },
});
