import { useState } from "react";
import { KeyboardAvoidingView, Modal as RNModal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import { CUSTOM_ACCENTS } from "@/domain/customTheme";
import { cardShape, fonts, pwaBarlow, tabularNums, themes, useTheme } from "@/theme";
import { CardBand } from "@/ui/CardBand";
import { Icon } from "@/ui/icons";
import { Segments } from "@/ui/Segments";
import { Switch } from "@/ui/Switch";
import { ColorPalette } from "./ColorPalette";
import { CALM_THEMES, CLASSIC_THEMES, CRAZY_THEMES, type ThemeFamily } from "./themeOptions";

const MODES = [
  { id: "dark", label: "Ciemny" },
  { id: "light", label: "Jasny" },
  { id: "system", label: "Jak telefon" },
] as const;

/** A piece of a workout in the theme in use: every tap below changes it at once (PWA LivePreview). */
function LivePreview() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  return (
    <View testID="theme-preview" importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={[cardShape(theme), styles.preview, { backgroundColor: c.surface, borderColor: c.border }]}>
      <CardBand />
      <View style={styles.previewHead}>
        <View style={[styles.previewTile, { backgroundColor: c.surface2 }]}>
          <Icon name="workouts" size={22} color={c.a2} />
        </View>
        <View style={styles.flex}>
          <Text numberOfLines={1} style={[styles.previewName, display(700, true), { color: c.text }]}>Wyciskanie hantli leżąc</Text>
          <Text style={[styles.previewMeta, { color: c.textMuted }]}>Klatka · 2 z 3 serii</Text>
        </View>
        <Text style={[styles.previewTime, display(700), tabularNums, { color: c.text }]}>31:06</Text>
      </View>
      <View style={styles.previewSet}>
        <View style={styles.previewCheck}>
          <Icon name="check" size={16} strokeWidth={3} color={c.a2} />
        </View>
        <Text style={[styles.flex, styles.previewSetName, { color: c.textSub }]}>Seria 1</Text>
        <Text style={[styles.previewRecord, { color: c.medal, backgroundColor: c.medalBg }]}>rekord</Text>
        <Text style={[styles.previewValue, display(800), tabularNums, { color: c.text }]}>
          28 <Text style={[styles.previewUnit, { color: c.textMuted }]}>kg ×</Text> 10
        </Text>
      </View>
      <View style={[styles.previewButton, { backgroundColor: c.btnBg, borderRadius: theme.button.radius ?? theme.radii.md }]}>
        <Text style={[styles.previewButtonText, { color: c.onAccent }]}>Zapisz serię</Text>
      </View>
    </View>
  );
}

/** One theme as its background, a card and its accent, in that theme's own colours (PWA Swatch). */
function Swatch({ option }: { option: ThemeFamily["dark"] }) {
  const { theme, themeName, setTheme } = useTheme();
  const c = theme.colors;
  const own = themes[option.id].colors;
  const active = themeName === option.id;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      accessibilityLabel={option.label}
      testID={`theme-${option.id}`}
      onPress={() => setTheme(option.id)}
      style={({ pressed }) => [styles.swatch, pressed && styles.pressed]}
    >
      <View style={[styles.swatchRing, { borderColor: active ? c.a1 : "transparent" }]}>
        <View style={[styles.swatchTile, { backgroundColor: own.bg, borderColor: own.borderStrong }]}>
          <View style={[styles.swatchBar, { backgroundColor: own.surface2 }]} />
          <View style={styles.swatchFoot}>
            <View style={[styles.swatchBar, styles.swatchAccent, { backgroundColor: own.a1 }]} />
            {active ? <Icon name="check" size={16} strokeWidth={3.5} color={own.text} /> : null}
          </View>
        </View>
      </View>
      <Text numberOfLines={1} style={[active ? styles.swatchLabelOn : styles.swatchLabel, { color: active ? c.a2 : c.text }]}>{option.label}</Text>
    </Pressable>
  );
}

const HEX_INPUT = /^#?([0-9A-Fa-f]{6})$/;

/** The editor of "Własny" (ADR 033): palette, hex field, quick presets and tint; any change is saved and applied at once (PWA CustomThemeEditor). */
function CustomThemeEditor({ onDragging }: { onDragging: (dragging: boolean) => void }) {
  const { theme, customTheme, setCustomTheme } = useTheme();
  const c = theme.colors;
  const change = (patch: Partial<typeof customTheme>) => setCustomTheme({ ...customTheme, ...patch });
  // The hex field keeps what is being typed and follows the stored accent when it changes elsewhere.
  const [hex, setHex] = useState(customTheme.accent);
  const [shownAccent, setShownAccent] = useState(customTheme.accent);
  if (shownAccent !== customTheme.accent) {
    setShownAccent(customTheme.accent);
    setHex(customTheme.accent);
  }
  const typeHex = (text: string) => {
    setHex(text);
    const m = HEX_INPUT.exec(text.trim());
    if (m) change({ accent: `#${m[1]!.toUpperCase()}` });
  };
  return (
    <View testID="custom-theme">
      <ColorPalette accent={customTheme.accent} onChange={(accent) => change({ accent })} onDragging={onDragging} />
      <View style={styles.hexRow}>
        <View testID="custom-accent-current" style={[styles.currentSwatch, { backgroundColor: customTheme.accent, borderColor: c.borderMed }]} />
        <TextInput
          testID="custom-accent-hex"
          accessibilityLabel="Kod koloru"
          value={hex}
          onChangeText={typeHex}
          onEndEditing={() => setHex(customTheme.accent)}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={7}
          style={[styles.hexInput, { color: c.text, backgroundColor: c.surface3, borderColor: c.borderMed }]}
        />
      </View>
      <Text style={[styles.quickTitle, { color: c.textSub }]}>Szybki wybór</Text>
      <View style={styles.swatches}>
        {CUSTOM_ACCENTS.map((a) => {
          const selected = customTheme.accent === a.hex;
          return (
            <Pressable
              key={a.hex}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              accessibilityLabel={a.label}
              testID={`custom-accent-${a.hex}`}
              onPress={() => change({ accent: a.hex })}
              style={[styles.accentHit, selected && { borderColor: c.text }]}
            >
              <View style={[styles.accent, { backgroundColor: a.hex }]} />
            </Pressable>
          );
        })}
      </View>
      <View style={styles.customSwitch}>
        <Switch
          testID="custom-theme-tinted"
          label="Tło w kolorze akcentu"
          checked={customTheme.tinted}
          onChange={(tinted) => change({ tinted })}
        />
      </View>
    </View>
  );
}

/**
 * "Wybierz motyw" (ADR 092, PWA ThemePicker): every theme on one screen under a live piece of a workout.
 * "Ciemny | Jasny | Jak telefon" picks the variant for all of them; a tap applies at once and the window stays open.
 * "Własny" opens its editor.
 */
export function ThemeSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { theme, themeName, customTheme, setCustomTheme, followSystem, setMode, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  // The modal covers the status bar (statusBarTranslucent), and screens under StatusFrame get a zero top inset.
  const top = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
  const [dragging, setDragging] = useState(false);
  const [editing, setEditing] = useState(false);
  const mode = theme.isDark ? "dark" : "light";
  const back = () => setEditing(false);
  const close = () => {
    back();
    onClose();
  };
  const grid = (families: readonly ThemeFamily[]) => (
    <View style={styles.grid}>
      {families.map((f) => (
        <Swatch key={f[mode].id} option={f[mode]} />
      ))}
    </View>
  );
  const custom = themeName === "custom";

  return (
    <RNModal visible={isOpen} animationType="slide" onRequestClose={editing ? back : close} statusBarTranslucent>
      {/* The hex field must stay above the iOS keyboard (as in ui/Modal). */}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={[styles.flex, { backgroundColor: c.bg }]}>
        <View testID="theme-sheet" style={[styles.window, { paddingTop: top + 12, paddingLeft: insets.left, paddingRight: insets.right }]}>
          <View style={styles.previewBox}>
            <LivePreview />
          </View>
          <View style={[styles.sheet, { backgroundColor: c.surface, borderColor: c.borderMed }]}>
            <View style={styles.header}>
              {editing ? (
                <Pressable accessibilityRole="button" accessibilityLabel="Wróć do motywów" testID="custom-theme-back" onPress={back} style={styles.back}>
                  <Icon name="chevronLeft" size={20} strokeWidth={2.2} color={c.textSub} />
                </Pressable>
              ) : null}
              <Text accessibilityRole="header" numberOfLines={1} style={[styles.title, display(800, true), { color: c.text }]}>
                {editing ? "Własny motyw" : "Wybierz motyw"}
              </Text>
              <Pressable accessibilityRole="button" testID="theme-done" onPress={close} style={styles.done}>
                <Text style={[styles.doneText, { color: c.a2 }]}>Gotowe</Text>
              </Pressable>
            </View>
            <ScrollView
              testID="theme-sheet-scroll"
              showsVerticalScrollIndicator={false}
              scrollEnabled={!dragging}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 20) }]}
            >
              <Segments quiet options={MODES} value={followSystem ? "system" : mode} onChange={setMode} testID="theme-mode" />
              {editing ? (
                <CustomThemeEditor onDragging={setDragging} />
              ) : (
                <>
                  {grid(CLASSIC_THEMES)}
                  <View>
                    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: c.textSub }]}>Spokojne</Text>
                    {grid(CALM_THEMES)}
                  </View>
                  <View>
                    <Text accessibilityRole="header" style={[styles.sectionTitle, { color: c.textSub }]}>Crazy themes</Text>
                    {grid(CRAZY_THEMES)}
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityState={{ selected: custom }}
                    testID="theme-custom"
                    onPress={() => {
                      setCustomTheme({ ...customTheme, mode });
                      setEditing(true);
                    }}
                    style={({ pressed }) => [styles.custom, { backgroundColor: c.surface2, borderColor: custom ? c.a1 : c.surface2 }, pressed && styles.pressed]}
                  >
                    <View style={[styles.customDot, { backgroundColor: customTheme.accent, borderColor: c.borderStrong }]} />
                    <View style={styles.flex}>
                      <Text style={[styles.customName, { color: c.text }]}>Własny</Text>
                      <Text style={[styles.customDesc, { color: c.textSub }]}>Paleta, kod koloru, tło w kolorze akcentu</Text>
                    </View>
                    <Icon name="chevronRight" size={14} strokeWidth={2.5} color={c.textMuted} />
                  </Pressable>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  window: { flex: 1, width: "100%", maxWidth: 672, alignSelf: "center" },
  previewBox: { paddingHorizontal: 16, paddingBottom: 12 },
  sheet: { flex: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, borderWidth: 1, borderBottomWidth: 0 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 20, paddingVertical: 8 },
  back: { width: 44, height: 44, marginLeft: -12, alignItems: "center", justifyContent: "center" },
  title: { flex: 1, minWidth: 0, fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 28 },
  done: { minHeight: 44, justifyContent: "center", paddingLeft: 8 },
  doneText: { fontFamily: fonts.dmSans[700], fontSize: 16, lineHeight: 22 },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  sectionTitle: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19, marginBottom: 8 },
  grid: { flexDirection: "row", gap: 6, marginHorizontal: -4 },
  swatch: { flex: 1, minWidth: 0, alignItems: "center", gap: 3 },
  swatchRing: { alignSelf: "stretch", borderWidth: 2, borderRadius: 18, padding: 2 },
  swatchTile: { height: 58, borderRadius: 14, borderWidth: 1, padding: 7, justifyContent: "space-between" },
  swatchBar: { height: 17, borderRadius: 5 },
  swatchAccent: { width: "60%" },
  swatchFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  swatchLabel: { fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 18 },
  swatchLabelOn: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18 },
  custom: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, borderWidth: 2 },
  customDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1 },
  customName: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  customDesc: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  preview: { padding: 16, overflow: "hidden" },
  previewHead: { flexDirection: "row", alignItems: "center", gap: 12 },
  previewTile: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  previewName: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 22 },
  previewMeta: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 18 },
  previewTime: { fontFamily: pwaBarlow[700], fontSize: 18 },
  previewSet: { minHeight: 44, marginTop: 4, flexDirection: "row", alignItems: "center", gap: 8 },
  previewCheck: { width: 28, alignItems: "center" },
  previewSetName: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  previewRecord: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16, borderRadius: 8, overflow: "hidden", paddingHorizontal: 8, paddingVertical: 2 },
  previewValue: { fontFamily: pwaBarlow[800], fontSize: 17 },
  previewUnit: { fontFamily: fonts.dmSans[500], fontSize: 13 },
  previewButton: { height: 44, marginTop: 4, alignItems: "center", justifyContent: "center" },
  previewButtonText: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  hexRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 14 },
  currentSwatch: { width: 44, height: 44, borderRadius: 12, borderWidth: 1 },
  hexInput: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontFamily: fonts.dmSans[700], fontSize: 15 },
  quickTitle: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19, paddingTop: 14, paddingBottom: 4 },
  swatches: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 4 },
  accentHit: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  accent: { width: 30, height: 30, borderRadius: 15 },
  customSwitch: { paddingVertical: 8 },
  pressed: { transform: [{ scale: 0.98 }] },
});
