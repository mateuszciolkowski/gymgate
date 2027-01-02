import * as Location from "expo-location";
import { useCallback, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { createGym, deleteGym, getProfile, listGyms, recentGymIds, updateGym, type Gym } from "@/db/repositories";
import type { Db } from "@/db/types";
import { nearestGyms, type Position } from "@/domain/gymNear";
import { gymAddress, searchGyms, type GymLike } from "@/domain/gymSearch";
import { useAction, useDbQuery, useSync } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, ConfirmModal, FormField, Icon, Modal, openUrl, Switch, TextField } from "@/ui";
import { GymMap } from "./GymMap";

const LOCATE_TIMEOUT_MS = 10_000;

/** The gym of a workout; `gymId` is null for none and for names typed before gyms existed. */
export interface GymChoice {
  gymId: string | null;
  gymName: string;
}

interface Props {
  value: GymChoice;
  onPick: (choice: GymChoice) => void;
  /** Another person's gym (ADR 175): the shared gyms and that person's own, without adding one. */
  ownGyms?: GymLike[];
}

/** Search with suggestions, "Bez siłowni", "Dodaj siłownię" (#249), the map and "W pobliżu" (#250; PWA GymPicker). */
export function GymPicker({ value, onPick, ownGyms }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const { gyms: known, profile, recent: recentIds } = useDbQuery(useCallback((db: Db) => ({ gyms: listGyms(db), profile: getProfile(db), recent: recentGymIds(db) }), []));
  const gyms = useMemo<GymLike[]>(() => (ownGyms ? [...known.filter((g) => !g.creatorUserId), ...ownGyms] : known), [known, ownGyms]);
  /** The user's own gyms, which they may change. */
  const own = useMemo(() => new Map(ownGyms || !profile ? [] : known.filter((g) => g.creatorUserId === profile.id).map((g) => [g.id, g])), [known, ownGyms, profile]);
  const recent = useMemo(() => (ownGyms ? ownGyms.map((g) => g.id) : [...recentIds, ...own.keys()]), [ownGyms, recentIds, own]);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Gym | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  // Kept only while the picker is open; never stored or sent to our server.
  const [position, setPosition] = useState<Position | null>(null);
  // Shown inline: a toast would be hidden behind the window this picker sits in.
  const [notice, setNotice] = useState<string | null>(null);
  const isOffline = useSync().offline;
  const defaultGymId = ownGyms ? value.gymId : profile?.defaultGymId;
  const results = useMemo<Array<{ gym: (typeof gyms)[number]; distance?: string }>>(
    () =>
      position && !query.trim()
        ? nearestGyms(gyms, position)
        : searchGyms(gyms, query, [...(defaultGymId ? [defaultGymId] : []), ...recent]).map((gym) => ({ gym })),
    [gyms, query, defaultGymId, recent, position],
  );
  const typed = query.trim();

  const locate = async () => {
    if (!isOffline) setMapOpen(true);
    setLocating(true);
    setNotice(null);
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return setNotice("Brak zgody na lokalizację. Wyszukaj siłownię albo przesuń mapę.");
      const { coords } = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("timeout")), LOCATE_TIMEOUT_MS);
        }),
      ]);
      setQuery("");
      setPosition({ latitude: coords.latitude, longitude: coords.longitude });
    } catch {
      setNotice("Nie udało się ustalić położenia");
    } finally {
      clearTimeout(timer);
      setLocating(false);
    }
  };

  const website = gyms.find((g) => g.id === value.gymId)?.website;
  const nearby = { pressed: position !== null, disabled: locating, label: locating ? "Szukam…" : "W pobliżu", onPress: () => void locate() };
  const noticeText = notice ? (
    <Text accessibilityLiveRegion="polite" style={[styles.address, styles.empty, { color: c.textMuted }]}>
      {notice}
    </Text>
  ) : null;

  if (adding) return <GymForm initialName={typed} isAdmin={profile?.isAdmin ?? false} onCancel={() => setAdding(false)} onSaved={onPick} />;
  if (editing) {
    const done = (choice: GymChoice) => {
      setEditing(null);
      if (editing.id === value.gymId) onPick(choice);
    };
    return <GymForm gym={editing} initialName={editing.name} isAdmin={false} onCancel={() => setEditing(null)} onSaved={done} onDeleted={() => done({ gymId: null, gymName: "" })} />;
  }

  return (
    <View style={[styles.box, { backgroundColor: c.surface2, borderColor: c.borderMed }]}>
      <View style={styles.search}>
        <TextField testID="gym-search" accessibilityLabel="Szukaj siłowni" value={query} onChangeText={setQuery} placeholder="Nazwa, ulica albo miasto" autoCorrect={false} returnKeyType="search" />
        <View style={styles.buttons}>
          <Toggle testID="gym-map-toggle" label="Mapa" onPress={() => setMapOpen(true)} />
          <Toggle testID="gym-nearby" {...nearby} />
        </View>
        {value.gymName ? (
          <View style={styles.buttons}>
            <Toggle testID="gym-none" label="✕ Bez siłowni" onPress={() => onPick({ gymId: null, gymName: "" })} />
          </View>
        ) : null}
      </View>
      {website ? (
        <Pressable testID="gym-website" accessibilityRole="link" onPress={() => void openUrl(website)} style={[styles.link, styles.website]}>
          <Text style={[styles.add, { color: c.a2 }]}>Strona siłowni</Text>
        </Pressable>
      ) : null}
      {mapOpen ? null : noticeText}
      <Modal isOpen={mapOpen} onClose={() => setMapOpen(false)} title="Mapa siłowni" subtitle="Dotknij znacznika, żeby wybrać siłownię" maxWidth="lg">
        {isOffline ? (
          <Text style={[styles.address, styles.empty, { color: c.textMuted }]}>Mapa wymaga internetu. Wyszukiwarka działa dalej.</Text>
        ) : (
          <View style={[styles.mapFrame, { borderColor: c.borderMed }]}>
            <GymMap gyms={gyms} position={position} onPick={(g) => onPick({ gymId: g.id, gymName: g.name })} />
          </View>
        )}
        {noticeText}
        <View style={[styles.buttons, styles.mapButtons]}>
          <Toggle testID="gym-map-nearby" {...nearby} />
        </View>
      </Modal>
      <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.results}>
        {results.map(({ gym: g, distance }) => (
          <View key={g.id} style={styles.line}>
          <Pressable testID={`gym-${g.id}`} accessibilityRole="button" accessibilityState={{ selected: g.id === value.gymId }} onPress={() => onPick({ gymId: g.id, gymName: g.name })} style={[styles.row, styles.flex]}>
            <Text numberOfLines={1} style={[styles.name, { color: g.id === value.gymId ? c.a2 : c.text }]}>
              {g.name}
            </Text>
            <Text numberOfLines={1} style={[styles.address, { color: c.textMuted }]}>
              {[distance, gymAddress(g), g.id === defaultGymId && "domyślna"].filter(Boolean).join(" · ")}
            </Text>
          </Pressable>
          {own.has(g.id) ? (
            <Pressable testID={`gym-edit-${g.id}`} accessibilityRole="button" accessibilityLabel={`Zmień siłownię ${g.name}`} onPress={() => setEditing(own.get(g.id)!)} style={styles.edit}>
              <Icon name="pencil" size={16} color={c.textSub} />
            </Pressable>
          ) : null}
          </View>
        ))}
        {typed && results.length === 0 ? <Text style={[styles.address, styles.empty, { color: c.textMuted }]}>Nie ma takiej siłowni na liście.</Text> : null}
      </ScrollView>
      <View style={[styles.footer, { borderTopColor: c.border }]}>
        {ownGyms ? null : (
          <Pressable testID="gym-add" accessibilityRole="button" onPress={() => setAdding(true)} style={styles.link}>
            <Text style={[styles.add, { color: c.a2 }]}>+ Dodaj siłownię</Text>
          </Pressable>
        )}
        <Pressable accessibilityRole="link" onPress={() => void openUrl("https://www.openstreetmap.org/copyright")} style={styles.link}>
          <Text style={[styles.source, { color: c.textMuted }]}>© OpenStreetMap</Text>
        </Pressable>
      </View>
    </View>
  );
}

function Toggle({ label, pressed = false, disabled, onPress, testID }: { label: string; pressed?: boolean; disabled?: boolean; onPress: () => void; testID: string }) {
  const c = useTheme().theme.colors;
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityState={{ selected: pressed, disabled }} disabled={disabled} onPress={onPress} style={[styles.toggle, { backgroundColor: c.surface, borderColor: pressed ? c.a1 : c.border }]}>
      <Text style={[styles.add, { color: pressed ? c.a2 : c.text }]}>{label}</Text>
    </Pressable>
  );
}

interface GymFormProps {
  /** The user's own gym to change; without it a new one is added. */
  gym?: Gym;
  initialName: string;
  isAdmin: boolean;
  onCancel: () => void;
  onSaved: (choice: GymChoice) => void;
  onDeleted?: () => void;
}

function GymForm({ gym: own, initialName, isAdmin, onCancel, onSaved, onDeleted }: GymFormProps) {
  const { theme } = useTheme();
  const c = theme.colors;
  const act = useAction();
  const [name, setName] = useState(initialName);
  const [street, setStreet] = useState(own?.street ?? "");
  const [city, setCity] = useState(own?.city ?? "");
  const [deleting, setDeleting] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  // Shown under the name field, which is what a save rejects (WCAG 3.3.1, #208, same as the PWA).
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    try {
      if (own) {
        act((ctx) => updateGym(ctx, own.id, { name, street, city }));
        return onSaved({ gymId: own.id, gymName: name.trim() });
      }
      const gym = act((ctx) => createGym(ctx, { name, street, city, isGlobal }));
      onSaved({ gymId: gym.id, gymName: gym.name });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Nie udało się zapisać siłowni");
    }
  };
  const remove = () => {
    setDeleting(false);
    act((ctx) => deleteGym(ctx, own!.id));
    onDeleted?.();
  };

  return (
    <View style={[styles.box, styles.form, { backgroundColor: c.surface2, borderColor: c.borderMed }]}>
      <FormField error={error} style={styles.field}>
        <TextField
          testID="gym-name"
          accessibilityLabel="Nazwa siłowni"
          invalid={Boolean(error)}
          value={name}
          onChangeText={(next) => {
            setName(next);
            setError(null);
          }}
          maxLength={200}
          placeholder="Nazwa siłowni"
        />
      </FormField>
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
          {own ? "Zapisz" : "Dodaj"}
        </Button>
      </View>
      {own ? <Button variant="ghost" testID="gym-delete" onPress={() => setDeleting(true)}>Usuń siłownię</Button> : null}
      <ConfirmModal title="Usuń siłownię" message={deleting ? `Usunąć „${own!.name}”? Treningi zostaną, ale znikną maszyny dodane w tej siłowni i ich zdjęcia.` : null} confirmLabel="Usuń siłownię" onClose={() => setDeleting(false)} onConfirm={remove} />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center" },
  edit: { width: 44, height: 44, marginRight: 6, alignItems: "center", justifyContent: "center" },
  box: { marginTop: 6, borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  search: { padding: 8, gap: 8 },
  toggle: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1 },
  results: { maxHeight: 208 },
  row: { minHeight: 44, justifyContent: "center", paddingHorizontal: 14, paddingVertical: 8 },
  name: { fontFamily: fonts.dmSans[700], fontSize: 13, lineHeight: 19 },
  address: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  empty: { paddingHorizontal: 14, paddingVertical: 8 },
  footer: { flexDirection: "row", justifyContent: "space-between", gap: 8, paddingHorizontal: 14, borderTopWidth: 1 },
  link: { minHeight: 44, justifyContent: "center" },
  website: { paddingHorizontal: 14 },
  add: { fontFamily: fonts.dmSans[700], fontSize: 13 },
  source: { fontFamily: fonts.dmSans[400], fontSize: 12 },
  mapFrame: { borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  mapButtons: { marginTop: 12 },
  form: { padding: 12, gap: 8 },
  buttons: { flexDirection: "row", gap: 8 },
  flex: { flex: 1 },
  field: { marginBottom: 0 },
});
