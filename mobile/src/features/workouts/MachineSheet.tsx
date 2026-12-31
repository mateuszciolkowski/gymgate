import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { createMachine, setItemMachine, type ItemMachine } from "@/db/repositories";
import { isShared, machineOfChoice, stationOf, type ReadyMachine, type StationExercise } from "@/domain/myMachines";
import { ValidationError } from "@/domain/validation";
import { ChoiceModal } from "@/features/machines/MachineModal";
import { MachineNameField } from "@/features/machines/MachineNameField";
import { MachineThumb } from "@/features/machines/MachineThumb";
import { ReadyMachines, useReadyMachines } from "@/features/machines/ReadyMachines";
import { useMyMachines } from "@/features/machines/useMyMachines";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, guardWrite, Icon, IconButton, Modal, useOpenAfterClose } from "@/ui";
import { WRITE_FAILED } from "@/ui/alerts";
import { sameWeightQuestion, setupUnitKey, type ItemMachineView, type MachineChoice } from "@/domain/machineSetups";
import { useWeightUnit } from "@/features/settings/weightUnitStore";
import { weightText } from "@/domain/weightUnit";

const errorText = (e: unknown) => (e instanceof ValidationError ? e.message : WRITE_FAILED);

/** One tappable row of a machine list: photo (null = none yet), label, tick for the current one, an optional badge ("pasuje") and extras. */
export function MachineRow({ label, thumb, selected = false, badge, testID, onPress, children }: { label: string; thumb?: string | null; selected?: boolean; badge?: string; testID?: string; onPress: () => void; children?: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={[styles.row, { backgroundColor: c.surface2, borderColor: selected ? c.a1 : c.border }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected }} testID={testID} onPress={onPress} style={styles.rowMain}>
        {thumb !== undefined ? <MachineThumb thumb={thumb} size={48} /> : null}
        <Text numberOfLines={2} style={[styles.rowText, { color: c.text }]}>
          {label}
        </Text>
        {badge ? <Text style={[styles.badge, { color: c.a2, borderColor: c.a1 }]}>{badge}</Text> : null}
        {selected ? <Icon name="check" color={c.a2} /> : null}
      </Pressable>
      {children}
    </View>
  );
}

/** "+ Dodaj inną maszynę": its name, and a name for the one used so far when it has none, so the two can be told apart. */
export function AddMachine({ view, exercise, testIDPrefix, onAdded }: { view: Pick<ItemMachineView, "gymId" | "choices">; exercise: StationExercise; testIDPrefix: string; onAdded: (id: string) => void }) {
  const act = useAction();
  const { theme } = useTheme();
  const [name, setName] = useState<string | null>(null);
  const [old, setOld] = useState("");
  const [error, setError] = useState<string | null>(null);
  const { gymId } = view;
  if (!gymId) return <Text style={[styles.note, { color: theme.colors.textSub }]}>Wybierz siłownię treningu, żeby dodać maszynę.</Text>;
  if (name === null) {
    return (
      <Button fullWidth variant="ghost" testID={`${testIDPrefix}-add`} onPress={() => setName("")}>
        + Dodaj inną maszynę
      </Button>
    );
  }
  const station = stationOf(exercise);
  const names = view.choices.map((ch) => ch.name);
  const oldUnnamed = view.choices.some((ch) => ch.gymMachineId === null && !ch.rowId);
  const add = () => {
    try {
      const machine = act((ctx) => createMachine(ctx, { gymId, name, station }));
      if (oldUnnamed && old.trim()) act((ctx) => createMachine(ctx, { gymId, name: old, ordinary: true, station }));
      setName(null);
      onAdded(machine.id);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <View style={styles.form}>
      <MachineNameField autoFocus label="Nowa maszyna" value={name} station={station} taken={[...names, old]} onChange={setName} testID={`${testIDPrefix}-name`} />
      {oldUnnamed ? <MachineNameField label="Ta, której używasz do tej pory (możesz pominąć)" value={old} station={station} taken={[...names, name]} onChange={setOld} testID={`${testIDPrefix}-old-name`} /> : null}
      {isShared(station) ? <Text style={[styles.note, { color: theme.colors.textSub }]}>Nazwa będzie też przy innych ćwiczeniach na tym sprzęcie.</Text> : null}
      <Button disabled={!name.trim()} testID={`${testIDPrefix}-add-save`} onPress={add}>
        Dodaj
      </Button>
      {error ? <Text accessibilityRole="alert" style={[styles.note, { color: theme.colors.error }]}>{error}</Text> : null}
    </View>
  );
}

/**
 * Ready machines of the gym (ADR 167). The first one picked names the ordinary machine, so a gym with one machine keeps
 * one; when there are results here already, the user says whether they come from it. `onPicked`: the machine of the item.
 */
export function ReadyChoices({ gymId, view, exercise, onPicked }: { gymId: string; view: Pick<ItemMachineView, "choices">; exercise: StationExercise; onPicked: (gymMachineId: string | null) => void }) {
  const act = useAction();
  const c = useTheme().theme.colors;
  const ready = useReadyMachines(gymId, [exercise]);
  const mine = useMyMachines();
  const [asked, setAsked] = useState<ReadyMachine | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unnamed = view.choices.find((ch) => ch.gymMachineId === null && !ch.rowId);
  const take = (r: ReadyMachine, ordinary: boolean) => {
    try {
      const added = act((ctx) => createMachine(ctx, { gymId, name: r.name, station: r.station ?? stationOf(exercise), exerciseIds: r.exerciseIds, sharedId: r.id, thumb: r.thumb, ...(ordinary && { ordinary }) }));
      onPicked(ordinary ? null : added.id);
    } catch (e) {
      setError(errorText(e));
    }
  };
  const pick = (r: ReadyMachine) => {
    if (unnamed && machineOfChoice(mine?.machines ?? [], unnamed, gymId, exercise).exercises.some((e) => e.last)) setAsked(r);
    else take(r, !!unnamed);
  };
  return (
    <>
      {asked ? (
        <View style={[styles.same, { borderTopColor: c.border }]}>
          <Text testID="ready-same" style={[styles.rowText, styles.question, { color: c.text }]}>{`Czy „${asked.name}” to maszyna, na której ćwiczysz tu do tej pory?`}</Text>
          <View style={styles.answers}>
            <Button style={styles.half} variant="secondary" testID="ready-same-yes" onPress={() => take(asked, true)}>Tak</Button>
            <Button style={styles.half} variant="secondary" testID="ready-same-no" onPress={() => take(asked, false)}>Nie, to inna</Button>
          </View>
        </View>
      ) : (
        <ReadyMachines {...ready} onPick={pick} />
      )}
      {error ? <Text accessibilityRole="alert" style={[styles.note, { color: c.error }]}>{error}</Text> : null}
    </>
  );
}

/** "Na której maszynie?" (#304, ADR 165): the machines of this exercise at the gym with photos; the pencil opens one to name it, add a photo or delete it. */
export function MachineSheet({ isOpen, onClose, itemId, view, exercise }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView; exercise: StationExercise }) {
  const thereUnit = useWeightUnit(setupUnitKey(exercise.id, view.reference));
  const act = useAction();
  const { theme } = useTheme();
  const c = theme.colors;
  const [editing, setEditing] = useState<MachineChoice | null>(null);
  const { openAfterClose, onDismiss } = useOpenAfterClose(onClose);
  const setMachine = (machine: ItemMachine) => guardWrite(() => act((ctx) => setItemMachine(ctx, itemId, machine)));
  const pick = (choice: MachineChoice) => {
    if (choice.key !== view.setup) setMachine({ gymMachineId: choice.gymMachineId, usualRatio: false });
    onClose();
  };
  return (
    <>
    {editing && view.gymId ? <ChoiceModal choice={editing} gymId={view.gymId} exercise={exercise} onClose={() => setEditing(null)} /> : null}
    <Modal scroll isOpen={isOpen} onClose={onClose} onDismiss={onDismiss} title="Na której maszynie?" maxWidth="sm">
      <View style={styles.list}>
        {view.choices.map((choice) => (
          <MachineRow key={choice.key} label={choice.label} thumb={choice.thumb} selected={choice.key === view.setup} testID={`machine-choice-${choice.key}`} onPress={() => pick(choice)}>
            {view.gymId ? (
              <IconButton label={`Nazwa i zdjęcie: ${choice.label}`} variant="ghost" size={44} testID={`machine-edit-${choice.key}`} onPress={() => openAfterClose(() => setEditing(choice))}>
                <Icon name="pencil" color={c.textMuted} />
              </IconButton>
            ) : null}
          </MachineRow>
        ))}
        {view.canUsual ? (
          <View style={[styles.same, { borderTopColor: c.border }]}>
            <Text testID="machine-same" style={[styles.rowText, styles.question, { color: c.text }]}>
              {sameWeightQuestion(view.referencePlace, view.referenceWeight === null ? null : weightText(view.referenceWeight, thereUnit))}
            </Text>
            <View style={styles.answers}>
              {[true, false].map((same) => {
                const selected = view.usualRatio === same;
                return (
                  <Pressable
                    key={String(same)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: selected }}
                    testID={same ? "machine-same-yes" : "machine-same-no"}
                    onPress={() => (selected ? undefined : setMachine({ gymMachineId: view.gymMachineId, usualRatio: same }))}
                    style={[styles.answer, { backgroundColor: c.surface2, borderColor: selected ? c.a1 : c.border }]}
                  >
                    <Text style={[styles.answerText, { color: selected ? c.a2 : c.text }]}>{same ? "Tak" : "Nie"}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text testID="machine-same-hint" style={[styles.note, { color: c.textSub }]}>
              {view.usualRatio ? "Wyniki z obu maszyn pokazujemy razem." : "Wyniki z tej maszyny pokazujemy osobno."}
            </Text>
          </View>
        ) : null}
        {view.gymId ? (
          <ReadyChoices
            gymId={view.gymId}
            view={view}
            exercise={exercise}
            onPicked={(gymMachineId) => {
              setMachine({ gymMachineId, usualRatio: false });
              onClose();
            }}
          />
        ) : null}
        <AddMachine
          view={view}
          exercise={exercise}
          testIDPrefix="machine"
          onAdded={(id) => {
            setMachine({ gymMachineId: id, usualRatio: false });
            onClose();
          }}
        />
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 12, paddingRight: 4 },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 12, paddingVertical: 8 },
  rowText: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  badge: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16, borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  form: { gap: 16, paddingTop: 8 },
  same: { borderTopWidth: 1, marginTop: 8, paddingTop: 16, gap: 10 },
  question: { flexGrow: 0, flexShrink: 0, flexBasis: "auto" },
  answers: { flexDirection: "row", gap: 10 },
  half: { flex: 1 },
  answer: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  answerText: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  note: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19 },
});
