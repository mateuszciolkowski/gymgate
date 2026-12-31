import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { listMachines } from "@/db/repositories";
import { brandIdeas, brandMatches, brandName, stationOf, type ReadyMachine, type StationExercise } from "@/domain/myMachines";
import { Pill } from "@/features/exercises/ExerciseCard";
import { useDbQuery, useSession } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { TextField } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { ReadyList } from "./ReadyMachines";

/** How long the user stops typing before the machines of that brand are looked for. */
const TYPED_MS = 400;

interface BrandFieldProps {
  gymId: string;
  exercise: StationExercise;
  value: string;
  onChange: (brand: string) => void;
  /** Brands met so far, those of this gym first. */
  used: readonly string[];
  names: Record<string, string>;
  disabled?: boolean;
  /** One of the machines proposed for the brand is this one. */
  onPick: (machine: ReadyMachine) => void;
}

/** The maker of a machine, optional (ADR 169, PWA BrandField): brands to tap, then the machines of that brand known from any gym (with a network). */
export function BrandField({ gymId, exercise, value, onChange, used, names, disabled, onPick }: BrandFieldProps) {
  const c = useTheme().theme.colors;
  const { api } = useSession().session;
  const rows = useDbQuery(listMachines) ?? [];
  const [found, setFound] = useState<{ brand: string; list: ReadyMachine[] } | null>(null);
  /** Brands to tap appear with the first touch: most people leave the field alone. */
  const [touched, setTouched] = useState(false);
  const brand = brandName(value, used);
  const station = stationOf(exercise);
  useEffect(() => {
    if (brand.length < 2 || !station) return;
    let alive = true;
    const url = `/api/gym-machines/shared?gymId=${gymId}&brand=${encodeURIComponent(brand)}&station=${encodeURIComponent(station)}`;
    const timer = setTimeout(() => void api.get<{ data: ReadyMachine[] }>(url).then((r) => alive && setFound({ brand, list: r.data ?? [] }), () => {}), TYPED_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [api, gymId, brand, station]);
  const matches = found?.brand === brand ? brandMatches(found.list, { gymId, exercise, machines: rows }) : [];
  return (
    <View style={styles.box}>
      <Text style={[styles.label, { color: c.text }]}>Marka <Text style={[styles.optional, { color: c.textSub }]}>opcjonalnie</Text></Text>
      <TextField accessibilityLabel="Marka, opcjonalnie" value={value} onFocus={() => setTouched(true)} onChangeText={onChange} placeholder="np. Technogym" maxLength={40} testID="machine-brand" style={styles.field} />
      {touched ? (
        <View style={styles.ideas}>
          {brandIdeas(value, used).map((b) => <Pill key={b} testID={`machine-brand-${b}`} label={b} active={false} onPress={() => onChange(b)} />)}
        </View>
      ) : null}
      <ReadyList title="Czy to ta?" machines={matches} names={names} gymId={gymId} disabled={disabled} onPick={onPick} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: 8 },
  label: { fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  optional: { fontFamily: fonts.dmSans[400] },
  field: { minHeight: 44 },
  ideas: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
