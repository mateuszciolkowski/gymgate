import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { getProfile, listExercises, listGyms, listMachines, loadCompletedForStats } from "@/db/repositories";
import type { Db } from "@/db/types";
import { homeGymId } from "@/domain/machineRatio";
import { unitPlaces, type UnitGroup, type UnitPlace } from "@/domain/unitPlaces";
import { parsePoundKeys } from "@/domain/weightUnit";
import { UnitSwitch } from "@/features/workouts/UnitSwitch";
import { useDbQuery } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Icon, Modal } from "@/ui";
import { ChoiceModal } from "./ChoiceModal";
import { Row, SettingsSection } from "./SettingsRow";
import { saveStatsUnit, saveWeightUnit, useStatsUnit, useWeightUnit, useWeightUnits } from "./weightUnitStore";

const UNITS = [
  { value: "kg", label: "kg" },
  { value: "lb", label: "lb" },
] as const;

function readGroups(db: Db, stored: string | null): UnitGroup[] {
  const workouts = loadCompletedForStats(db);
  return unitPlaces({
    keys: parsePoundKeys(stored),
    workouts,
    home: homeGymId(getProfile(db)?.defaultGymId ?? null, workouts),
    machines: listMachines(db),
    gymNames: Object.fromEntries(listGyms(db).map((g) => [g.id, g.name])),
    exerciseNames: Object.fromEntries(listExercises(db).map((e) => [e.id, e.name])),
  });
}

// `?? []` stays out of the hook: with it the React Compiler cannot keep the callback.
function useUnitGroups(stored: string | null): UnitGroup[] {
  return useDbQuery(useCallback((db: Db) => readGroups(db, stored), [stored]));
}

function PlaceRow({ title, place }: { title: string; place: UnitPlace }) {
  const { theme } = useTheme();
  const unit = useWeightUnit(place.key);
  return (
    <View style={styles.place}>
      <Text style={[styles.label, { color: theme.colors.textSub }]}>{place.label}</Text>
      <UnitSwitch unit={unit} onChange={(next) => saveWeightUnit(place.key, next)} label={`${title}, ${place.label}`} testID={`unit-${place.key}`} />
    </View>
  );
}

/** Settings → Trening → "Jednostki" (ADR 086, PWA UnitsSection): the unit of statistics, and which machines are in lb. */
export function UnitsSection() {
  const { theme } = useTheme();
  const c = theme.colors;
  const statsUnit = useStatsUnit();
  const [pickStats, setPickStats] = useState(false);
  // Kept as it was on opening: a place switched to kg stays on the list, so it can be switched back.
  const [open, setOpen] = useState<UnitGroup[] | null>(null);
  const groups = useUnitGroups(useWeightUnits()) ?? [];

  return (
    <SettingsSection title="Jednostki">
      <Row testID="settings-stats-unit" icon={<Icon name="stats" color={c.textSub} />} label="Statystyki i wykresy" desc={statsUnit === "lb" ? "Wszystko w funtach (lb)" : "Wszystko w kilogramach (kg)"} onPress={() => setPickStats(true)} />
      <Row
        testID="settings-machine-units"
        icon={<Icon name="dumbbell" color={c.textSub} />}
        label="Funty na maszynach"
        desc={groups.length > 0 ? groups.map((g) => g.title).join(", ") : "Teraz wszystko wpisujesz w kg"}
        onPress={() => setOpen(groups)}
      />
      {pickStats ? (
        <ChoiceModal
          title="Statystyki i wykresy"
          subtitle="W jakiej jednostce pokazywać rekordy, statystyki i wykresy. Ciężary z każdej maszyny są przeliczane na tę jedną."
          options={UNITS}
          value={statsUnit}
          testIDPrefix="stats-unit"
          onClose={() => setPickStats(false)}
          onSave={(unit) => {
            saveStatsUnit(unit);
            setPickStats(false);
          }}
        />
      ) : null}
      {open ? (
        <Modal isOpen onClose={() => setOpen(null)} title="Funty na maszynach" subtitle="W czym wpisujesz ciężar na każdej siłowni i maszynie">
          {open.length === 0 ? (
            <Text style={[styles.label, { color: c.textSub }]}>
              Nic nie jest jeszcze w funtach. W treningu wybierz „Wpisz sam” i przełącz kg na lb. Ćwiczenie pojawi się tutaj ze wszystkimi swoimi siłowniami.
            </Text>
          ) : (
            <ScrollView style={styles.list} contentContainerStyle={styles.groups}>
              {open.map((g) => (
                <View key={`${g.title}|${g.places[0]!.key}`}>
                  <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>{g.title}</Text>
                  {g.places.map((p) => (
                    <PlaceRow key={p.key} title={g.title} place={p} />
                  ))}
                </View>
              ))}
            </ScrollView>
          )}
        </Modal>
      ) : null}
    </SettingsSection>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: 420 },
  groups: { gap: 16 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21, marginBottom: 4 },
  place: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 44 },
  label: { flexShrink: 1, fontFamily: fonts.dmSans[500], fontSize: 13, lineHeight: 19 },
});
