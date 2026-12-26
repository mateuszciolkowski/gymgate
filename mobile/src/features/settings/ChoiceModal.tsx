import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Modal } from "@/ui";

/** A settings value picked from a row of options (PWA ChoiceModal): "Cel tygodniowy" (#222), "Przyciski − i +" (#207), "Sylwetka" (#147). */
export function ChoiceModal<T extends string | number>({
  title,
  subtitle,
  options,
  value,
  testIDPrefix,
  onSave,
  onClose,
}: {
  title: string;
  subtitle: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T;
  testIDPrefix: string;
  onSave: (value: T) => void;
  onClose: () => void;
}) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={subtitle}>
      <View style={styles.row} accessibilityLabel={title}>
        {options.map((o) => (
          <Pressable
            key={o.value}
            testID={`${testIDPrefix}-${o.value}`}
            accessibilityRole="button"
            accessibilityState={{ selected: value === o.value }}
            onPress={() => onSave(o.value)}
            style={[styles.option, { backgroundColor: value === o.value ? c.a1 : c.surface2 }]}
          >
            <Text style={[styles.text, { color: value === o.value ? c.onAccent : c.text }, tabularNums]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 6 },
  option: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  text: { fontFamily: fonts.dmSans[700], fontSize: 16 },
});
