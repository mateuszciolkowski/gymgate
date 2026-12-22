import { Pressable, StyleSheet, TextInput, View } from "react-native";
import { fonts, useTheme } from "@/theme";
import { Icon } from "./icons";

interface Props {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  /** When the placeholder alone does not name the field. */
  label?: string;
  /** Of the input; the clear button gets `<testID>-clear`. */
  testID: string;
}

/** Search box with a magnifier and a clear button, 48 px high (PWA SearchField). */
export function SearchField({ value, onChange, placeholder, label = placeholder, testID }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={[styles.box, { backgroundColor: c.surface2, borderColor: c.border }]}>
      <Icon name="search" size={17} color={c.textMuted} />
      <TextInput
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={c.textMuted}
        selectionColor={c.a1}
        autoCorrect={false}
        returnKeyType="search"
        style={[styles.input, { color: c.text }]}
      />
      {value ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Wyczyść wyszukiwanie" testID={`${testID}-clear`} onPress={() => onChange("")} style={styles.clear}>
          <Icon name="close" size={15} strokeWidth={2.5} color={c.textMuted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48, borderRadius: 12, borderWidth: 1, paddingLeft: 14, paddingRight: 4 },
  input: { flex: 1, alignSelf: "stretch", padding: 0, fontFamily: fonts.dmSans[400], fontSize: 16 },
  clear: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
});
