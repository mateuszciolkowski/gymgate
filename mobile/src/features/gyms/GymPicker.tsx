import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { createGym, getProfile, listGyms, recentGymIds } from "@/db/repositories";
import type { Db } from "@/db/types";
import { gymAddress, searchGyms } from "@/domain/gymSearch";
import { useAction, useDbQuery } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, openUrl, showToast, Switch, TextField } from "@/ui";

/** The gym of a workout; `gymId` is null for none and for names typed before gyms existed. */
export interface GymChoice {
  gymId: string | null;
  gymName: string;
}

interface Props {
  value: GymChoice;
  onPick: (choice: GymChoice) => void;
}

/** Search with suggestions, "Bez siłowni" and "Dodaj siłownię" (#249; PWA GymPicker). */
export function GymPicker({ value, onPick }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { gyms, profile, recent } = useDbQuery(useCallback((db: Db) => ({ gyms: listGyms(db), profile: getProfile(db), recent: recentGymIds(db) }), []));
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const defaultGymId = profile?.defaultGymId;
  const results = useMemo(() => searchGyms(gyms, query, [...(defaultGymId ? [defaultGymId] : []), ...recent]), [gyms, query, defaultGymId, recent]);
  const typed = query.trim();

  if (adding) return <AddGym initialName={typed} isAdmin={profile?.isAdmin ?? false} onCancel={() => setAdding(false)} onAdded={onPick} />;

  return (
    <View style={[styles.box, { backgroundColor: c.surface2, borderColor: c.borderMed }]}>
      <View style={styles.search}>
        <TextField testID="gym-search" accessibilityLabel="Szukaj siłowni" value={query} onChangeText={setQuery} placeholder="Nazwa, ulica albo miasto" autoCorrect={false} returnKeyType="search" />
      </View>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.results}>
        {typed ? null : (
          <Pressable testID="gym-none" accessibilityRole="button" onPress={() => onPick({ gymId: null, gymName: "" })} style={styles.row}>
            <Text style={[styles.address, { color: value.gymName ? c.textMuted : c.a2 }]}>Bez siłowni</Text>
          </Pressable>
        )}
        {results.map((g) => (
          <Pressable key={g.id} testID={`gym-${g.id}`} accessibilityRole="button" accessibilityState={{ selected: g.id === value.gymId }} onPress={() => onPick({ gymId: g.id, gymName: g.name })} style={styles.row}>
            <Text numberOfLines={1} style={[styles.name, { color: g.id === value.gymId ? c.a2 : c.text }]}>
              {g.name}
            </Text>
            <Text numberOfLines={1} style={[styles.address, { color: c.textMuted }]}>
              {[gymAddress(g), g.id === defaultGymId && "domyślna"].filter(Boolean).join(" · ")}
            </Text>
          </Pressable>
        ))}
        {typed && results.length === 0 ? <Text style={[styles.address, styles.empty, { color: c.textMuted }]}>Nie ma takiej siłowni na liście.</Text> : null}
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: c.border }]}>
        <Pressable testID="gym-add" accessibilityRole="button" onPress={() => setAdding(true)} style={styles.link}>
          <Text style={[styles.add, { color: c.a2 }]}>+ Dodaj siłownię</Text>
        </Pressable>
        <Pressable accessibilityRole="link" onPress={() => void openUrl("https://www.openstreetmap.org/copyright")} style={styles.link}>
          <Text style={[styles.source, { color: c.textMuted }]}>© OpenStreetMap</Text>
        </Pressable>
      </View>
    </View>
  );
}

function AddGym({ initialName, isAdmin, onCancel, onAdded }: { initialName: string; isAdmin: boolean; onCancel: () => void; onAdded: (choice: GymChoice) => void }) {
  const { theme } = useTheme();
  const c = theme.colors;
  const act = useAction();
  const [name, setName] = useState(initialName);
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [isGlobal, setIsGlobal] = useState(false);

  const save = () => {
    try {
      const gym = act((ctx) => createGym(ctx, { name, street, city, isGlobal }));
      onAdded({ gymId: gym.id, gymName: gym.name });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Nie udało się dodać siłowni");
    }
  };

  return (
    <View style={[styles.box, styles.form, { backgroundColor: c.surface2, borderColor: c.borderMed }]}>
      <TextField testID="gym-name" accessibilityLabel="Nazwa siłowni" value={name} onChangeText={setName} maxLength={200} placeholder="Nazwa siłowni" />
      <TextField testID="gym-street" accessibilityLabel="Ulica i numer" value={street} onChangeText={setStreet} maxLength={200} placeholder="Ulica i numer (opcjonalnie)" />
      <TextField testID="gym-city" accessibilityLabel="Miasto" value={city} onChangeText={setCity} maxLength={100} placeholder="Miasto (opcjonalnie)" />
      {isAdmin ? (
        <Switch testID="gym-global" checked={isGlobal} onChange={setIsGlobal} label="Widoczna dla wszystkich" description="Bez tego widzisz ją tylko Ty" />
      ) : (
        <Text style={[styles.source, { color: c.textMuted }]}>Tę siłownię widzisz tylko Ty.</Text>
      )}
      <View style={styles.buttons}>
        <Button variant="secondary" testID="gym-add-cancel" onPress={onCancel} style={styles.flex}>
          Wróć
        </Button>
        <Button testID="gym-add-save" disabled={!name.trim()} onPress={save} style={styles.flex}>
          Dodaj
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 6, borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  search: { padding: 8 },
  results: { maxHeight: 208 },
  row: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 8 },
  name: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  address: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  empty: { paddingHorizontal: 14, paddingVertical: 8 },
  footer: { flexDirection: "row", justifyContent: "space-between", gap: 8, paddingHorizontal: 14, borderTopWidth: 1 },
  link: { minHeight: 44, justifyContent: "center" },
  add: { fontFamily: fonts.dmSans[700], fontSize: 13 },
  source: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  form: { padding: 12, gap: 8 },
  buttons: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
});
