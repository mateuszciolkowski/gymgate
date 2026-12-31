import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Body, { type Slug } from "react-native-body-highlighter";
import { DRAWN_MUSCLES, isDrawnPicked, narrowMuscle, toggleDrawn } from "@/domain/muscleLoad";
import { BODY_PARTS, muscleLabel, MUSCLES, musclesOfPart } from "@/domain/muscles";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, FilterChip, Modal } from "@/ui";
import { togglePart } from "./MusclePickerModal";

/** Parts of the drawing without a muscle to pick; they need a colour too, or the drawing paints its own grey. */
const REST: Slug[] = ["ankles", "feet", "hair", "hands", "head", "knees"];
const SLUGS = [...(Object.keys(DRAWN_MUSCLES) as Slug[]), ...REST];

/**
 * All filters of the exercise list in one window (ADR 170, PWA ExerciseFilterModal). The body and the tiles show and change the
 * same choice: a tap on a tile picks the whole part at once, and its muscles appear below only to narrow it.
 */
export function ExerciseFilterModal({ isOpen, onClose, picked, onChange, toggles, canClear, onClear, doneLabel }: {
  isOpen: boolean;
  onClose: () => void;
  picked: string[];
  onChange: (picked: string[]) => void;
  /** Filters other than muscles. */
  toggles: { label: string; testID: string; on: boolean; onToggle: () => void }[];
  canClear: boolean;
  onClear: () => void;
  /** "Pokaż 24 ćwiczenia". */
  doneLabel: string;
}) {
  const c = useTheme().theme.colors;
  const [open, setOpen] = useState<string | null>(null);
  const part = BODY_PARTS.find((p) => p.value === open);
  const muscles = part ? musclesOfPart(part.value) : [];
  const count = muscles.filter((m) => picked.includes(m)).length;
  const close = () => {
    setOpen(null);
    onClose();
  };
  const press = (slug?: string) => {
    const own = slug && DRAWN_MUSCLES[slug];
    if (!own) return;
    setOpen(MUSCLES.find((m) => m.value === own[0])!.part);
    onChange(toggleDrawn(picked, slug));
  };
  const data = SLUGS.map((slug) => ({ slug, color: isDrawnPicked(picked, slug) ? c.a1 : c.surface3 }));
  const heading = [styles.heading, { color: c.textSub }];
  return (
    <Modal isOpen={isOpen} onClose={close} title="Filtruj ćwiczenia">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.group}>
          {/* The tiles below do the same with a screen reader. */}
          <View testID="filter-body" style={styles.bodies} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {(["front", "back"] as const).map((side) => (
              <Body key={side} side={side} gender={loadBodyGender()} scale={0.41} data={data} defaultFill={c.surface3} border={c.borderMed} onBodyPartPress={(b) => press(b.slug)} />
            ))}
          </View>
          <View style={styles.tiles}>
            {BODY_PARTS.map((p) => {
              const all = musclesOfPart(p.value).length;
              const n = musclesOfPart(p.value).filter((m) => picked.includes(m)).length;
              return (
                <View key={p.value} style={styles.third}>
                  <Tile
                    testID={`exercise-group-part-${p.value}`}
                    label={n > 0 && n < all ? `${p.label} · ${n}` : p.label}
                    on={n > 0}
                    onPress={() => {
                      setOpen(p.value);
                      onChange(togglePart(picked, p.value));
                    }}
                  />
                </View>
              );
            })}
          </View>
          {part && count > 0 && muscles.length > 1 ? (
            <View>
              <Text accessibilityRole="header" style={heading}>{part.label}, tylko wybrane mięśnie</Text>
              <View style={styles.chips}>
                {muscles.map((m) => (
                  <FilterChip key={m} testID={`exercise-group-muscle-${m}`} label={muscleLabel(m)} isActive={count < muscles.length && picked.includes(m)} onPress={() => onChange(narrowMuscle(picked, muscles, m))} />
                ))}
              </View>
            </View>
          ) : null}
        </View>
        {toggles.length > 0 ? (
          <View>
            <Text accessibilityRole="header" style={heading}>Pokaż tylko</Text>
            <View style={styles.toggles}>
              {toggles.map((t) => (
                <View key={t.testID} style={styles.fill}>
                  <Tile testID={t.testID} label={t.label} on={t.on} onPress={t.onToggle} />
                </View>
              ))}
            </View>
          </View>
        ) : null}
      </ScrollView>
      <View style={styles.footer}>
        <Button testID="exercise-group-clear" variant="secondary" size="lg" disabled={!canClear} onPress={onClear} style={styles.clear}>Wyczyść</Button>
        <Button testID="exercise-group-done" size="lg" onPress={close} style={styles.done}>{doneLabel}</Button>
      </View>
    </Modal>
  );
}

function Tile({ testID, label, on, onPress }: { testID: string; label: string; on: boolean; onPress: () => void }) {
  const c = useTheme().theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      testID={testID}
      onPress={onPress}
      style={[styles.tile, { backgroundColor: on ? c.recordBg : c.surface2, borderColor: on ? c.a1 : c.border }]}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tileText, tabularNums, { color: on ? c.a2 : c.text }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { flexShrink: 1 },
  content: { gap: 20 },
  group: { gap: 16 },
  bodies: { flexDirection: "row", justifyContent: "center", gap: 28 },
  tiles: { flexDirection: "row", flexWrap: "wrap", margin: -4 },
  third: { width: "33.333%", padding: 4 },
  tile: { minHeight: 44, paddingHorizontal: 2, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  tileText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 18 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18, marginBottom: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  toggles: { flexDirection: "row", gap: 8 },
  fill: { flex: 1 },
  footer: { flexDirection: "row", gap: 10, marginTop: 16 },
  clear: { paddingHorizontal: 16 },
  done: { flex: 1, paddingHorizontal: 10 },
});
