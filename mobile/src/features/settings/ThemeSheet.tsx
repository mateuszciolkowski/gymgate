import { useState } from "react";
import { KeyboardAvoidingView, Modal as RNModal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View, useWindowDimensions } from "react-native";
import { initialWindowMetrics, useSafeAreaInsets } from "react-native-safe-area-context";
import { CUSTOM_ACCENTS } from "@/domain/customTheme";
import {
  customThemeFrom,
  displayFontFamily,
  fonts,
  pwaBarlow,
  themes,
  toBoxShadow,
  useTheme,
  type GeneratedThemeName,
  type Theme,
  type ThemeName,
} from "@/theme";
import { Icon } from "@/ui/icons";
import { BAR_TABS } from "@/ui/navigation/tabs";
import { Switch } from "@/ui/Switch";
import { HIT_SLOP_Y } from "@/ui/touch";
import { ColorPalette } from "./ColorPalette";
import { CALM_THEMES, CRAZY_THEMES, THEME_OPTIONS, type PairedThemeOption, type ThemeOption } from "./themeOptions";

/**
 * A tiny training screen in that theme's own colours (PWA ThemePreview). A theme with two variants also shows its shape:
 * display font, radii, card border, shadow and band (ADR 032, 082).
 */
function ThemePreview({ t, shaped = false }: { t: Theme; shaped?: boolean }) {
  const p = t.colors;
  return (
    <View style={[styles.preview, { backgroundColor: p.bg }]}>
      {shaped ? (
        <Text
          style={[
            styles.previewTitle,
            { color: p.text, fontFamily: displayFontFamily(t.display, 700), textTransform: t.display.transform },
          ]}
        >
          Trening 120
        </Text>
      ) : (
        <View style={[styles.bar, styles.half, { backgroundColor: p.text }]} />
      )}
      <View
        style={[
          styles.previewCard,
          { backgroundColor: p.surface, borderColor: p.border },
          shaped && { borderRadius: t.radii.md, borderWidth: t.cardBorderWidth, boxShadow: toBoxShadow(t.shadow) },
        ]}
      >
        {shaped && t.band ? (
          <View style={[styles.previewBand, { borderTopLeftRadius: t.radii.md, borderTopRightRadius: t.radii.md }]}>
            {t.band.map((color, i) => (
              <View key={i} style={[styles.previewStripe, { backgroundColor: color }]} />
            ))}
          </View>
        ) : null}
        <View style={[styles.line, { width: "40%", backgroundColor: p.textMuted }]} />
        <View style={[styles.bar, { width: "20%", backgroundColor: p.a2 }]} />
      </View>
      <View style={[styles.previewButton, { backgroundColor: p.btnBg }, shaped && { borderRadius: t.radii.md }]}>
        <View style={[styles.line, { width: "33%", backgroundColor: p.onAccent }]} />
      </View>
      {/* The theme's bottom-bar icons, the first one active. */}
      <View testID="theme-preview-icons" style={styles.previewIcons}>
        {BAR_TABS.map((tab, i) => (
          <Icon key={tab.id} name={tab.icon} size={16} color={i === 0 ? p.a1 : p.textSub} theme={t} />
        ))}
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
      <ThemePreview t={themes[option.id]} />
      <View style={styles.cardText}>
        <Text style={[styles.label, { color: c.text }]}>{option.label}</Text>
        <Text style={[styles.desc, { color: c.textMuted }]}>{option.desc}</Text>
      </View>
      {active ? <View testID="theme-active" /> : null}
    </Pressable>
  );
}

const VARIANTS = [
  { mode: "dark", label: "Ciemny" },
  { mode: "light", label: "Jasny" },
] as const;

/** A calm or crazy theme: the card picks the variant on its "Ciemny | Jasny" switch; the switch picks it at once (PWA PairedThemeCard). */
function PairedThemeCard({
  kind,
  option,
  onPick,
}: {
  kind: "calm" | "crazy";
  option: PairedThemeOption;
  onPick: (id: ThemeName, close: boolean) => void;
}) {
  const { theme, themeName } = useTheme();
  const c = theme.colors;
  const activeMode = themeName.startsWith(`${option.base}-`) ? (themeName.endsWith("-dark") ? "dark" : "light") : null;
  const [mode, setMode] = useState<"dark" | "light">(activeMode ?? option.first);
  const id = `${option.base}-${mode}` as GeneratedThemeName;
  const active = activeMode !== null;
  return (
    <View
      testID={`${kind}-theme-${option.base}`}
      style={[styles.card, { backgroundColor: c.surface2, borderColor: active ? c.a1 : c.borderMed, borderWidth: active ? 2 : 1 }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel={`${option.label}, ${option.desc}`}
        testID={`${kind}-theme-pick-${option.base}`}
        onPress={() => onPick(id, true)}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <ThemePreview t={themes[id]} shaped />
        <View style={styles.crazyText}>
          <Text style={[styles.label, { color: c.text }]}>{option.label}</Text>
          <Text style={[styles.desc, { color: c.textMuted }]}>{option.desc}</Text>
        </View>
      </Pressable>
      <View accessibilityLabel={`${option.label}: wariant`} style={[styles.switch, { backgroundColor: c.surface3 }]}>
        {VARIANTS.map((v) => (
          <Pressable
            hitSlop={HIT_SLOP_Y}
            key={v.mode}
            accessibilityRole="button"
            accessibilityState={{ selected: mode === v.mode }}
            testID={`${kind}-theme-${option.base}-${v.mode}`}
            onPress={() => {
              setMode(v.mode);
              onPick(`${option.base}-${v.mode}` as ThemeName, false);
            }}
            style={[styles.switchBtn, mode === v.mode && { backgroundColor: c.btnBg }]}
          >
            <Text style={[styles.switchText, { color: mode === v.mode ? c.onAccent : c.textSub }]}>{v.label}</Text>
          </Pressable>
        ))}
      </View>
      {active ? <View testID="theme-active" /> : null}
    </View>
  );
}

const HEX_INPUT = /^#?([0-9A-Fa-f]{6})$/;

/**
 * The "Własny" theme (ADR 033), first among the classic themes: a preview in the derived colours and the editor
 * under it, always shown — free colour palette, hex field, quick presets, mode and tint. Any change saves the
 * settings and applies the theme at once; tapping the preview applies it and closes (PWA CustomThemeCard).
 */
function CustomThemeCard({ onPicked, onDragging }: { onPicked: () => void; onDragging: (dragging: boolean) => void }) {
  const { theme, themeName, customTheme, setCustomTheme } = useTheme();
  const c = theme.colors;
  const active = themeName === "custom";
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
    <View
      testID="custom-theme"
      style={[styles.customCard, { backgroundColor: c.surface2, borderColor: active ? customTheme.accent : c.borderMed }]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: active }}
        accessibilityLabel="Własny, Twoje kolory"
        testID="custom-theme-pick"
        onPress={() => {
          setCustomTheme(customTheme);
          onPicked();
        }}
        style={({ pressed }) => pressed && styles.pressed}
      >
        <ThemePreview t={customThemeFrom(customTheme)} />
        <View style={styles.crazyText}>
          <Text style={[styles.label, { color: c.text }]}>Własny</Text>
          <Text style={[styles.desc, { color: c.textMuted }]}>Dowolny kolor akcentu</Text>
        </View>
      </Pressable>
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
              style={[styles.swatchHit, selected && { borderColor: c.text }]}
            >
              <View style={[styles.swatch, { backgroundColor: a.hex }]} />
            </Pressable>
          );
        })}
      </View>
      <View accessibilityLabel="Własny: wariant" style={[styles.switch, { backgroundColor: c.surface3 }]}>
        {VARIANTS.map((v) => (
          <Pressable
            hitSlop={HIT_SLOP_Y}
            key={v.mode}
            accessibilityRole="button"
            accessibilityState={{ selected: customTheme.mode === v.mode }}
            testID={`custom-theme-${v.mode}`}
            onPress={() => change({ mode: v.mode })}
            style={[styles.switchBtn, customTheme.mode === v.mode && { backgroundColor: c.btnBg }]}
          >
            <Text style={[styles.switchText, { color: customTheme.mode === v.mode ? c.onAccent : c.textSub }]}>{v.label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={styles.customSwitch}>
        <Switch
          testID="custom-theme-tinted"
          label="Tło w kolorze akcentu"
          checked={customTheme.tinted}
          onChange={(tinted) => change({ tinted })}
        />
      </View>
      {active ? <View testID="theme-active" /> : null}
    </View>
  );
}

/**
 * Bottom sheet "Wybierz motyw" (PWA ThemePicker): "Własny", calm, dark, light and crazy sections; picking applies and
 * closes. It stays inside the screen: at most the window minus the top inset and a gap, the list scrolls inside.
 */
export function ThemeSheet({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const { theme, themeName, setTheme, display } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // The modal covers the status bar (statusBarTranslucent), and screens under StatusFrame get a zero top inset.
  const top = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
  const [dragging, setDragging] = useState(false);

  return (
    <RNModal visible={isOpen} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      {/* The hex field must stay above the iOS keyboard (as in ui/Modal). */}
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.fill}>
        <Pressable accessible={false} style={styles.backdrop} onPress={onClose} />
        <View
          testID="theme-sheet"
          style={[
            styles.sheet,
            { backgroundColor: c.surface, borderColor: c.borderMed, maxHeight: height - top - SHEET_GAP, paddingBottom: Math.max(insets.bottom, 28), paddingLeft: 20 + insets.left, paddingRight: 20 + insets.right, boxShadow: [{ offsetX: 0, offsetY: -8, blurRadius: 40, color: "rgba(0,0,0,0.5)" }] },
          ]}
        >
          <View style={[styles.handle, { backgroundColor: c.surface3 }]} />
          <Text accessibilityRole="header" style={[styles.title, display(800, true), { color: c.text }]}>
            Wybierz motyw
          </Text>
          <ScrollView testID="theme-sheet-scroll" showsVerticalScrollIndicator={false} scrollEnabled={!dragging} keyboardShouldPersistTaps="handled">
            <View style={styles.section}>
              <CustomThemeCard onPicked={onClose} onDragging={setDragging} />
            </View>
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: c.textSub }]}>Spokojne</Text>
              <View style={styles.grid}>
                {CALM_THEMES.map((o) => (
                  <PairedThemeCard
                    kind="calm"
                    key={o.base}
                    option={o}
                    onPick={(id, close) => {
                      setTheme(id);
                      if (close) onClose();
                    }}
                  />
                ))}
              </View>
            </View>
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
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: c.textSub }]}>Crazy themes</Text>
              <View style={styles.grid}>
                {CRAZY_THEMES.map((o) => (
                  <PairedThemeCard
                    kind="crazy"
                    key={o.base}
                    option={o}
                    onPick={(id, close) => {
                      setTheme(id);
                      if (close) onClose();
                    }}
                  />
                ))}
              </View>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </RNModal>
  );
}

const SHEET_GAP = 16;

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: "flex-end" },
  backdrop: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(0,0,0,0.65)" },
  sheet: { flexShrink: 1, width: "100%", maxWidth: 672, alignSelf: "center", borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, paddingTop: 24 },
  handle: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, marginBottom: 20 },
  title: { fontFamily: pwaBarlow[800], fontSize: 20, lineHeight: 30, marginBottom: 16 },
  section: { marginBottom: 20 },
  sectionTitle: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, marginBottom: 10 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  card: { width: "47%", flexGrow: 1, borderRadius: 16, overflow: "hidden" },
  customCard: { borderRadius: 16, overflow: "hidden", borderWidth: 2 },
  hexRow: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 12, paddingTop: 14 },
  currentSwatch: { width: 44, height: 44, borderRadius: 12, borderWidth: 1 },
  hexInput: { flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, paddingHorizontal: 12, fontFamily: fonts.dmSans[700], fontSize: 15 },
  quickTitle: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 4 },
  swatches: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 4, paddingHorizontal: 8 },
  swatchHit: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, borderColor: "transparent", alignItems: "center", justifyContent: "center" },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  customSwitch: { paddingHorizontal: 12, paddingBottom: 12, paddingTop: 4 },
  pressed: { transform: [{ scale: 0.98 }] },
  preview: { gap: 6, padding: 10 },
  half: { width: "50%" },
  bar: { height: 6, borderRadius: 999 },
  line: { height: 4, borderRadius: 999 },
  previewCard: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderRadius: 8, borderWidth: 1, padding: 8 },
  previewIcons: { flexDirection: "row", justifyContent: "space-around", paddingTop: 2 },
  previewButton: { height: 16, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  cardText: { paddingHorizontal: 12, paddingVertical: 10 },
  crazyText: { paddingHorizontal: 12, paddingTop: 10 },
  previewTitle: { fontSize: 12, lineHeight: 14 },
  previewBand: { position: "absolute", top: 0, left: 0, right: 0, overflow: "hidden" },
  previewStripe: { height: 2 },
  switch: { flexDirection: "row", gap: 4, margin: 12, marginTop: 8, padding: 2, borderRadius: 8 },
  switchBtn: { flex: 1, minHeight: 32, borderRadius: 6, alignItems: "center", justifyContent: "center" },
  switchText: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  desc: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
