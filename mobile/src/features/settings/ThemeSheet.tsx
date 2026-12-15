import { Modal as RNModal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, pwaBarlow, themes, useTheme, type ThemeName } from "@/theme";
import { THEME_OPTIONS, type ThemeOption } from "./themeOptions";

/** A tiny training screen in that theme's own colours (PWA ThemePreview). */
function ThemePreview({ id }: { id: ThemeName }) {
  const p = themes[id].colors;
  return (
    <View style={[styles.preview, { backgroundColor: p.bg }]}>
      <View style={[styles.bar, styles.half, { backgroundColor: p.text }]} />
      <View style={[styles.previewCard, { backgroundColor: p.surface, borderColor: p.border }]}>
        <View style={[styles.line, { width: "40%", backgroundColor: p.textMuted }]} />
        <View style={[styles.bar, { width: "20%", backgroundColor: p.a2 }]} />
      </View>
      <View style={[styles.previewButton, { backgroundColor: p.btnBg }]}>
        <View style={[styles.line, { width: "33%", backgroundColor: p.onAccent }]} />
      </View>
    </View>
  );
}

function ThemeCard({ option, active, onPick }: { option: ThemeOption; active: boolean; onPick: () => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={`${option.label}, ${option.desc}`}
      testID={`theme-option-${option.id}`}
      onPress={onPick}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: c.surface2, borderColor: active ? c.a1 : c.borderMed, borderWidth: active ? 2 : 1 },
        pressed && styles.pressed,
      ]}
    >
      <ThemePreview id={option.id} />
      <View style={styles.cardText}>
        <Text style={[styles.label, { color: c.text }]}>{option.label}</Text>
        <Text style={[styles.desc, { color: c.textMuted }]}>{option.desc}</Text>
      </View>
      {active ? <View testID="theme-active" /> : null}
    </Pressable>
  );
}

/** Bottom sheet "Wybierz motyw" (PWA ThemePicker): dark and light sections, picking applies and closes. */
export function ThemeSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { theme, themeName, setTheme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();

  return (
    <RNModal visible={isOpen} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.fill}>
        <Pressable accessible={false} style={styles.backdrop} onPress={onClose} />
        <View
          testID="theme-sheet"
          style={[
            styles.sheet,
            { backgroundColor: c.surface, borderColor: c.borderMed, paddingBottom: Math.max(insets.bottom, 28), boxShadow: [{ offsetX: 0, offsetY: -8, blurRadius: 40, color: "rgba(0,0,0,0.5)" }] },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: c.surface3 }]} />
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
            Wybierz motyw
          </Text>
          <ScrollView showsVerticalScrollIndicator={false}>
            {[true, false].map((isDark) => (
              <View key={String(isDark)} style={styles.section}>
                <Text style={[styles.sectionTitle, { color: c.textSub }]}>{isDark ? "Ciemne" : "Jasne"}</Text>
                <View style={styles.grid}>
                  {THEME_OPTIONS.filter((t) => t.isDark === isDark).map((t) => (
                    <ThemeCard
                      key={t.id}
                      option={t}
                      active={themeName === t.id}
                      onPick={() => {
                        setTheme(t.id);
                        onClose();
                      }}
                    />
                  ))}
                </View>
              </View>
            ))}
          </ScrollView>
        </View>
      </View>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.65)" },
  sheet: { maxHeight: "88%", width: "100%", maxWidth: 672, alignSelf: "center", borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, paddingTop: 24, paddingHorizontal: 20 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 20 },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 30, marginBottom: 16 },
  section: { marginBottom: 20 },
  sectionTitle: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: { width: "47%", flexGrow: 1, borderRadius: 16, overflow: "hidden" },
  pressed: { transform: [{ scale: 0.98 }] },
  preview: { gap: 6, padding: 10 },
  half: { width: "50%" },
  bar: { height: 6, borderRadius: 999 },
  line: { height: 4, borderRadius: 999 },
  previewCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 8, borderWidth: 1, padding: 8 },
  previewButton: { height: 16, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  cardText: { paddingHorizontal: 12, paddingVertical: 10 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  desc: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
