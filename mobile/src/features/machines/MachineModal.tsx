import { useEffect, useState } from "react";
import { Image } from "expo-image";
import { Pressable, StyleSheet, View } from "react-native";
import { createMachine, deleteMachine, setMachineThumb, updateMachine } from "@/db/repositories";
import { exercisesWord } from "@/domain/formatters";
import { gymLabel, gymSetText } from "@/domain/gymResults";
import { brandName, exercisesToPick, machineOfChoice, usesOf, usesToSave, type MyMachine, type ReadyMachine, type StationExercise } from "@/domain/myMachines";
import { useStatsUnit } from "@/features/settings/weightUnitStore";
import { messageOf, photoSrc, pickPhotoWithThumb } from "@/features/workouts/gymPhotoApi";
import { useAction, useDb, useSession, useSync } from "@/providers";
import { fonts, tabularNums, useTheme } from "@/theme";
import { Button, Icon, Modal, SearchField } from "@/ui";
import { ScaledText as Text } from "@/ui/ScaledText";
import { BrandField } from "./BrandField";
import { keepUnnamed } from "./DefaultMachine";
import { MachineNameField } from "./MachineNameField";
import { ReadyMachines, useReadyMachines } from "./ReadyMachines";
import { useMyMachines } from "./useMyMachines";

/** How many exercises of an ordinary machine are asked for an older photo (ADR 105). */
const OLD_PHOTOS = 3;
const TITLES = { ready: "Która to maszyna?", name: "Nazwa maszyny", uses: "Do czego jej używasz?", photo: "Zdjęcie maszyny" };

/** One machine (ADR 165): photo, name, what is done on it, and everything that can be changed (PWA MachineModal). */
export function MachineModal({ machine, onClose }: { machine: MyMachine | null; onClose: () => void }) {
  // The key stays when an ordinary machine gets its row, so a photo being saved is not lost.
  return machine && <Machine key={machine.ordinary ? `${machine.gym}|${machine.station}` : machine.key} machine={machine} onClose={onClose} />;
}

/** The same window for a machine picked in the workout. */
export function ChoiceModal({ choice, gymId, exercise, onClose }: { choice: { rowId: string | null; label: string }; gymId: string; exercise: StationExercise; onClose: () => void }) {
  const mine = useMyMachines();
  return mine ? <MachineModal machine={machineOfChoice(mine.machines, choice, gymId, exercise)} onClose={onClose} /> : null;
}

function Machine({ machine: m, onClose }: { machine: MyMachine; onClose: () => void }) {
  const mine = useMyMachines();
  const { db } = useDb();
  const { api } = useSession().session;
  const { engine } = useSync();
  const act = useAction();
  const unit = useStatsUnit();
  const c = useTheme().theme.colors;
  const [step, setStep] = useState<"main" | "ready" | "name" | "uses" | "photo" | "delete">("main");
  const [name, setName] = useState(m.named ? m.name : "");
  const [typedBrand, setBrand] = useState<string | null>(null);
  const [uses, setUses] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    const imageAt = async (url: string) => (await api.get<{ data: { image: string } | null }>(url)).data?.image ?? null;
    const load = async () => {
      if (m.id && m.thumb) return imageAt(`/api/gym-machines/${m.id}/photo`);
      if (!m.ordinary) return null;
      // A photo added before ADR 165 belongs to the exercise and the gym.
      for (const e of m.exercises.slice(0, OLD_PHOTOS)) {
        const old = await imageAt(`/api/gym-photos/${e.id}/${m.gym}`);
        if (old) return old;
      }
      return null;
    };
    // Without a network the small photo stays.
    load().then((image) => alive && setPhoto(image), () => {});
    return () => {
      alive = false;
    };
    // The exercises are new objects after every sync; the photo changes with these only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, m.id, m.thumb, m.gym, m.ordinary]);

  const marked = mine ? usesOf(m, mine.rows, mine.exercises) : [];
  const ready = useReadyMachines(m.gym, (mine?.exercises ?? []).filter((e) => marked.includes(e.id)), m.id);
  if (!mine) return null;
  const { rows, exercises, gymNames } = mine;
  const savedBrand = rows.find((r) => r.id === m.id)?.brand ?? "";
  const brand = typedBrand ?? savedBrand;
  /** An exercise done on it, to find the same machine at other gyms. */
  const about = exercises.find((e) => marked.includes(e.id));

  /** An ordinary machine gets its row with the first change. */
  const saveRow = (change: { name?: string; brand?: string; exerciseIds?: string[] } = {}): string => {
    if (!m.id) return act((ctx) => createMachine(ctx, { gymId: m.gym, name: change.name ?? m.name.slice(0, 40), ordinary: true, station: m.station, ...(change.brand && { brand: change.brand }), ...(change.exerciseIds && { exerciseIds: change.exerciseIds }) })).id;
    const id = m.id;
    if (Object.keys(change).length > 0) act((ctx) => updateMachine(ctx, id, change));
    return id;
  };
  const run = async (change: () => unknown) => {
    setBusy(true);
    setError(null);
    try {
      await change();
      setStep("main");
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };
  /** The name and the photo of a ready machine; the results and the exercises stay the user's. */
  const pickReady = ({ id: sharedId, name: picked, brand: maker, thumb }: ReadyMachine) =>
    run(() => {
      setName(picked);
      act((ctx) => {
        if (m.id) updateMachine(ctx, m.id, { name: picked, brand: maker, sharedId, thumb });
        else createMachine(ctx, { gymId: m.gym, name: picked, ordinary: true, station: m.station, brand: maker, sharedId, thumb });
      });
    });
  const savePhoto = (from: "camera" | "library") =>
    run(async () => {
      const made = await pickPhotoWithThumb(from);
      if (!made) return;
      const id = saveRow();
      // The server must know the machine before its photo.
      await engine?.syncNow();
      await api.put(`/api/gym-machines/${id}/photo`, made);
      setMachineThumb(db, id, made.thumb);
      setPhoto(made.image);
    });

  // One with a photo is already told apart; a picked one is not asked about again.
  const canPick = !photo && !m.thumb && !rows.find((r) => r.id === m.id)?.sharedId && ready.here.length + ready.chain.length > 0;
  const shown = photo ?? m.thumb;
  const text = [styles.text, { color: c.textSub }];
  const title = step === "main" ? m.name : step === "delete" ? (m.ordinary ? "Usunąć nazwę i zdjęcie?" : "Usunąć maszynę?") : TITLES[step];
  const wanted = query.trim().toLowerCase();

  return (
    <Modal
      isOpen
      scroll
      onClose={onClose}
      title={title}
      subtitle={step === "main" ? gymLabel(m.gym, gymNames) : m.name}
      maxWidth="sm"
      onBack={step === "main" ? undefined : () => (setStep("main"), setError(null))}
    >
      <View style={styles.box} testID="machine-modal">
        {step === "main" ? (
          <>
            {shown ? (
              <Image source={{ uri: photoSrc(shown) }} accessibilityLabel={`Zdjęcie: ${m.name}`} contentFit="cover" style={styles.photo} />
            ) : (
              <Text style={text}>Zdjęcie ułatwi Ci znaleźć tę maszynę. Administrator może je dodać do wspólnej listy, więc zrób je bez ludzi w kadrze.</Text>
            )}
            {canPick ? <Button fullWidth disabled={busy} testID="machine-ready" onPress={() => setStep("ready")}>Wybierz z gotowych</Button> : null}
            <View style={styles.pair}>
              <Button style={styles.half} variant={m.named || canPick ? "secondary" : "primary"} disabled={busy} testID="machine-rename" onPress={() => setStep("name")}>
                {m.named ? "Zmień nazwę" : "Nazwij"}
              </Button>
              <Button style={styles.half} variant="secondary" testID="machine-photo" onPress={() => setStep("photo")}>
                {shown ? "Zmień zdjęcie" : "Dodaj zdjęcie"}
              </Button>
            </View>
            {m.exercises.length > 0 ? (
              <View testID="machine-results">
                <Text accessibilityRole="header" style={[styles.heading, { color: c.text }]}>Ostatnie wyniki tutaj</Text>
                {m.exercises.map((e, i) => (
                  <View key={e.id} style={[styles.result, i > 0 && { borderTopWidth: 1, borderTopColor: c.border }]}>
                    <Text style={[text, styles.fill]}>{e.name}</Text>
                    <Text style={[styles.value, { color: c.text }, tabularNums]}>{e.last ? gymSetText(e.last, unit) : "brak"}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            <Button
              fullWidth
              variant="secondary"
              testID="machine-uses"
              onPress={() => {
                setUses(marked);
                setQuery("");
                setStep("uses");
              }}
            >
              {`Zmień ćwiczenia (${marked.length})`}
            </Button>
            {m.id ? (
              <Button fullWidth variant="ghost" testID="machine-delete" onPress={() => setStep("delete")}>
                {m.ordinary ? "Usuń nazwę i zdjęcie" : "Usuń maszynę"}
              </Button>
            ) : null}
          </>
        ) : null}
        {step === "ready" ? <ReadyMachines {...ready} gymId={m.gym} disabled={busy} onPick={(r) => void pickReady(r)} /> : null}
        {step === "photo" ? (
          <>
            <Button fullWidth loading={busy} testID="machine-photo-camera" onPress={() => void savePhoto("camera")}>Zrób zdjęcie</Button>
            <Button fullWidth variant="secondary" disabled={busy} testID="machine-photo-library" onPress={() => void savePhoto("library")}>Wybierz z galerii</Button>
          </>
        ) : null}
        {step === "name" ? (
          <>
            <MachineNameField autoFocus label="Jak ją nazywasz?" value={name} station={m.station} taken={rows.filter((r) => r.gymId === m.gym && r.id !== m.id).map((r) => r.name)} onChange={setName} testID="machine-name" />
            {about ? <BrandField gymId={m.gym} exercise={about} value={brand} onChange={setBrand} used={ready.brands} names={ready.names} disabled={busy} onPick={(r) => void pickReady(r)} /> : null}
            <Button fullWidth disabled={!name.trim() || (m.named && name.trim() === m.name && brand.trim() === savedBrand)} testID="machine-name-save" onPress={() => void run(() => saveRow({ name, ...(brand.trim() !== savedBrand && { brand: brandName(brand, ready.brands) }) }))}>Zapisz</Button>
          </>
        ) : null}
        {step === "uses" ? (
          <>
            <Text style={text}>Zaznacz ćwiczenia, które na niej robisz. Przy nich zobaczysz jej nazwę i zdjęcie.</Text>
            <SearchField value={query} onChange={setQuery} placeholder="Szukaj ćwiczenia" testID="machine-uses-search" />
            <Button fullWidth disabled={uses.length === 0} testID="machine-uses-save" onPress={() => void run(() => saveRow({ exerciseIds: usesToSave(uses, m.station, exercises) }))}>
              {uses.length === 0 ? "Zaznacz choć jedno" : `Zapisz: ${uses.length} ${exercisesWord(uses.length)}`}
            </Button>
            <View>
              {exercisesToPick(m, exercises)
                .filter((e) => e.name.toLowerCase().includes(wanted))
                .map((e) => {
                  const checked = uses.includes(e.id);
                  return (
                    <Pressable
                      key={e.id}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      testID={`machine-use-${e.id}`}
                      onPress={() => setUses((ids) => (checked ? ids.filter((id) => id !== e.id) : [...ids, e.id]))}
                      style={styles.use}
                    >
                      <View style={[styles.check, { borderColor: checked ? c.a1 : c.borderMed, backgroundColor: checked ? c.a1 : "transparent" }]}>
                        {checked ? <Icon name="check" size={14} color={c.onAccent} /> : null}
                      </View>
                      <Text style={[styles.useName, { color: c.text }]}>{e.name}</Text>
                    </Pressable>
                  );
                })}
            </View>
          </>
        ) : null}
        {step === "delete" ? (
          <>
            <Text style={text}>{m.ordinary ? "Treningi i wyniki zostają." : "Treningi zostają. Wyniki z tej maszyny połączą się ze zwykłą na tej siłowni."}</Text>
            <View style={styles.pair}>
              <Button style={styles.half} variant="secondary" onPress={() => setStep("main")}>Zostaw</Button>
              <Button style={styles.half} variant="danger" testID="machine-delete-yes" onPress={() => void run(() => {
                act((ctx) => deleteMachine(ctx, m.id!));
                if (m.ordinary) keepUnnamed(m.gym, m.station);
                onClose();
              })}>Usuń</Button>
            </View>
          </>
        ) : null}
        {error ? <Text accessibilityRole="alert" style={[text, { color: c.error }]}>{error}</Text> : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  box: { gap: 12 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 21 },
  photo: { width: "100%", height: 210, borderRadius: 16 },
  pair: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  heading: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21, marginTop: 4 },
  result: { flexDirection: "row", gap: 12, paddingVertical: 10 },
  fill: { flex: 1, minWidth: 0 },
  value: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 21 },
  use: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  check: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  useName: { flex: 1, fontFamily: fonts.dmSans[500], fontSize: 15, lineHeight: 21 },
});
