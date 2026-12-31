import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Body, { type Slug } from "react-native-body-highlighter";
import { DRAWN_MUSCLES, isDrawnPicked, narrowMuscle, toggleDrawn } from "@/domain/muscleLoad";
import { BODY_PARTS, muscleLabel, musclesOfPart } from "@/domain/muscles";
import { loadBodyGender } from "@/features/settings/progressionStore";
import { fonts, tabularNums, useTheme } from "@/theme";
import { ActionList, ActionRow, Button, Modal } from "@/ui";
import { partFilters, togglePart } from "./MusclePickerModal";

/** Parts of the drawing without a muscle to pick; they need a colour too, or the drawing paints its own grey. */
const REST: Slug[] = ["ankles", "feet", "hair", "hands", "head", "knees"];
const SLUGS = [...(Object.keys(DRAWN_MUSCLES) as Slug[]), ...REST];

/**
 * All filters of the exercise list in one window (ADR 170, PWA ExerciseFilterModal). The body and the tiles show and change the
 * same choice: a tap on a tile picks the whole part. "Dokładne mięśnie" is a second step with every picked part, to narrow any of them.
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
  const [detail, setDetail] = useState(false);
  const count = (part: string) => musclesOfPart(part).filter((m) => picked.includes(m)).length;
  // Only parts with something to choose from.
  const parts = BODY_PARTS.filter((p) => count(p.value) > 0 && musclesOfPart(p.value).length > 1);
  const narrowed = parts.filter((p) => count(p.value) < musclesOfPart(p.value).length).map((p) => p.value as string);
  const narrowing = detail && parts.length > 0;
  const close = () => {
    setDetail(false);
    onClose();
  };
  const press = (slug?: string) => {
    if (slug && DRAWN_MUSCLES[slug]) onChange(toggleDrawn(picked, slug));
  };
  const data = SLUGS.map((slug) => ({ slug, color: isDrawnPicked(picked, slug) ? c.a1 : c.surface3 }));
  const heading = [styles.heading, { color: c.textSub }];
  return (
    <Modal isOpen={isOpen} onClose={close} title={narrowing ? "Dokładne mięśnie" : "Filtruj ćwiczenia"} onBack={narrowing ? () => setDetail(false) : undefined}>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.group}>
          {/* The tiles below do the same with a screen reader. */}
          <View testID="filter-body" style={styles.bodies} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {(["front", "back"] as const).map((side) => (
              <Body key={side} side={side} gender={loadBodyGender()} scale={0.375} data={data} defaultFill={c.surface3} border={c.borderMed} onBodyPartPress={(b) => press(b.slug)} />
            ))}
          </View>
          {narrowing ? parts.map((p) => {
            const muscles = musclesOfPart(p.value);
            const whole = !narrowed.includes(p.value);
            return (
              <View key={p.value}>
                <Text accessibilityRole="header" style={[styles.part, { color: c.text }]}>{p.label}</Text>
                <View style={styles.tiles}>
                  <View style={styles.halfTile}>
                    <Tile wide testID={`exercise-group-all-${p.value}`} label="Wszystkie" on={whole} onPress={() => onChange([...picked.filter((m) => !muscles.includes(m)), ...muscles])} />
                  </View>
                  {muscles.map((m) => (
                    <View key={m} style={styles.halfTile}>
                      <Tile wide testID={`exercise-group-muscle-${m}`} label={muscleLabel(m)} on={!whole && picked.includes(m)} onPress={() => onChange(narrowMuscle(picked, muscles, m))} />
                    </View>
                  ))}
                </View>
              </View>
            );
          }) : (
            <>
              <View style={styles.tiles}>
                {BODY_PARTS.map((p) => (
                  <View key={p.value} style={styles.third}>
                    <Tile
                      testID={`exercise-group-part-${p.value}`}
                      label={p.label}
                      on={count(p.value) > 0}
                      onPress={() => onChange(count(p.value) === 0 ? togglePart(picked, p.value) : picked.filter((m) => !musclesOfPart(p.value).includes(m)))}
                    />
                  </View>
                ))}
              </View>
              {/* Always there, so the tiles do not move under the finger. */}
              <ActionList>
                <ActionRow
                  label="Dokładne mięśnie"
                  desc={parts.length === 0 ? "Najpierw wybierz partię" : narrowed.length === 0 ? "Wszystkie w wybranych partiach" : partFilters(picked).filter((f) => narrowed.includes(f.part)).map((f) => f.label).join(", ")}
                  disabled={parts.length === 0}
                  testID="exercise-group-detail"
                  onPress={() => setDetail(true)}
                />
              </ActionList>
            </>
          )}
        </View>
        {!narrowing && toggles.length > 0 ? (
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
        {narrowing ? null : <Button testID="exercise-group-clear" variant="secondary" size="lg" disabled={!canClear} onPress={onClear} style={styles.clear}>Wyczyść</Button>}
        <Button testID="exercise-group-done" size="lg" onPress={close} style={styles.done}>{doneLabel}</Button>
      </View>
    </Modal>
  );
}

function Tile({ testID, label, on, wide, onPress }: { testID: string; label: string; on: boolean; /** Room beside a long name. */ wide?: boolean; onPress: () => void }) {
  const c = useTheme().theme.colors;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      testID={testID}
      onPress={onPress}
      style={[styles.tile, wide && styles.wide, { backgroundColor: on ? c.recordBg : c.surface2, borderColor: on ? c.a1 : c.border }]}
    >
      <Text numberOfLines={2} style={[styles.tileText, tabularNums, { color: on ? c.a2 : c.text }]}>{label}</Text>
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
  halfTile: { width: "50%", padding: 4 },
  wide: { paddingHorizontal: 8 },
  part: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20, marginBottom: 8 },
  tile: { minHeight: 44, paddingHorizontal: 2, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  tileText: { fontFamily: fonts.dmSans[600], fontSize: 13, lineHeight: 17, textAlign: "center" },
  heading: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 18, marginBottom: 8 },
  toggles: { flexDirection: "row", gap: 8 },
  fill: { flex: 1 },
  footer: { flexDirection: "row", gap: 10, marginTop: 16 },
  clear: { paddingHorizontal: 16 },
  done: { flex: 1, paddingHorizontal: 10 },
});
