import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { createMachine, deleteMachine, renameMachine, setItemMachine, type ItemMachine } from "@/db/repositories";
import { ValidationError } from "@/domain/validation";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, guardWrite, Icon, IconButton, Modal, TextField } from "@/ui";
import { WRITE_FAILED } from "@/ui/alerts";
import type { ItemMachineView, MachineChoice } from "@/domain/machineSetups";

const errorText = (e: unknown) => (e instanceof ValidationError ? e.message : WRITE_FAILED);

/** One tappable row of a machine list: label, tick for the current one, an optional badge ("pasuje") and extras. */
export function MachineRow({ label, selected = false, badge, testID, onPress, children }: { label: string; selected?: boolean; badge?: string; testID?: string; onPress: () => void; children?: React.ReactNode }) {
  const { theme } = useTheme();
  const c = theme.colors;
  return (
    <View style={[styles.row, { backgroundColor: c.surface2, borderColor: selected ? c.a1 : c.border }]}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected }} testID={testID} onPress={onPress} style={styles.rowMain}>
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

/** "+ Dodaj maszynę": a name field saved as a machine of `gymId`; `onAdded` gets the new machine's id. */
export function AddMachine({ gymId, testIDPrefix, onAdded }: { gymId: string | null; testIDPrefix: string; onAdded: (id: string) => void }) {
  const act = useAction();
  const { theme } = useTheme();
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!gymId) return <Text style={[styles.confirmText, { color: theme.colors.textSub }]}>Wybierz siłownię treningu, żeby dodać maszynę.</Text>;
  if (name === null) {
    return (
      <Button fullWidth variant="ghost" testID={`${testIDPrefix}-add`} onPress={() => setName("")}>
        + Dodaj maszynę
      </Button>
    );
  }
  const add = () => {
    try {
      const machine = act((ctx) => createMachine(ctx, { gymId, name }));
      setName(null);
      onAdded(machine.id);
    } catch (e) {
      setError(errorText(e));
    }
  };
  return (
    <View style={styles.inline}>
      <TextField autoFocus value={name} onChangeText={setName} placeholder="np. Brama szeroka" maxLength={40} invalid={!!error} testID={`${testIDPrefix}-name`} style={styles.inlineField} />
      <Button testID={`${testIDPrefix}-add-save`} onPress={add}>
        Dodaj
      </Button>
      {error ? <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text> : null}
    </View>
  );
}

/** "Zmień maszynę" (#304): standard machine and the user's machines of the gym, "same ratio as usual", add, rename, delete. */
export function MachineSheet({ isOpen, onClose, itemId, view }: { isOpen: boolean; onClose: () => void; itemId: string; view: ItemMachineView }) {
  const act = useAction();
  const { theme } = useTheme();
  const c = theme.colors;
  const [renaming, setRenaming] = useState<{ id: string; name: string; error?: string } | null>(null);
  const [deleting, setDeleting] = useState<MachineChoice | null>(null);
  const setMachine = (machine: ItemMachine) => guardWrite(() => act((ctx) => setItemMachine(ctx, itemId, machine)));
  const close = () => {
    setRenaming(null);
    setDeleting(null);
    onClose();
  };
  const pick = (choice: MachineChoice) => {
    if (choice.key !== view.setup) setMachine({ gymMachineId: choice.gymMachineId, usualRatio: false });
    close();
  };
  const rename = () => {
    if (!renaming) return;
    try {
      act((ctx) => renameMachine(ctx, renaming.id, renaming.name));
      setRenaming(null);
    } catch (e) {
      setRenaming({ ...renaming, error: errorText(e) });
    }
  };
  return (
    <Modal scroll isOpen={isOpen} onClose={close} title="Na której maszynie?" maxWidth="sm">
      <View style={styles.list}>
        {view.choices.map((choice) =>
          renaming?.id === choice.gymMachineId ? (
            <View key={choice.key} style={styles.inline}>
              <TextField autoFocus value={renaming.name} onChangeText={(name) => setRenaming({ id: renaming.id, name })} maxLength={40} invalid={!!renaming.error} testID="machine-rename-name" style={styles.inlineField} />
              <Button testID="machine-rename-save" onPress={rename}>
                Zapisz
              </Button>
              {renaming.error ? <Text style={[styles.error, { color: c.error }]}>{renaming.error}</Text> : null}
            </View>
          ) : deleting?.key === choice.key ? (
            <View key={choice.key} style={[styles.confirm, { borderColor: c.border }]}>
              <Text style={[styles.confirmText, { color: c.textSub }]}>{`Usunąć maszynę „${choice.name}”? Treningi na niej wrócą do standardowej.`}</Text>
              <View style={styles.confirmButtons}>
                <Button
                  variant="danger"
                  testID="machine-delete-yes"
                  onPress={() => {
                    guardWrite(() => act((ctx) => deleteMachine(ctx, choice.gymMachineId!)));
                    setDeleting(null);
                  }}
                >
                  Usuń
                </Button>
                <Button variant="secondary" onPress={() => setDeleting(null)}>
                  Anuluj
                </Button>
              </View>
            </View>
          ) : (
            <MachineRow key={choice.key} label={choice.label} selected={choice.key === view.setup} testID={`machine-choice-${choice.key}`} onPress={() => pick(choice)}>
              {choice.gymMachineId ? (
                <View style={styles.rowActions}>
                  <IconButton label="Zmień nazwę" variant="ghost" size={32} testID={`machine-rename-${choice.gymMachineId}`} onPress={() => setRenaming({ id: choice.gymMachineId!, name: choice.name ?? "" })}>
                    <Icon name="pencil" color={c.textMuted} />
                  </IconButton>
                  <IconButton label="Usuń maszynę" variant="ghost" size={32} testID={`machine-delete-${choice.gymMachineId}`} onPress={() => setDeleting(choice)}>
                    <Icon name="bin" color={c.textMuted} />
                  </IconButton>
                </View>
              ) : null}
            </MachineRow>
          ),
        )}
        {view.canUsual ? (
          <>
            <MachineRow
              label="Te same ciężary co na zwykłej maszynie"
              selected={view.usualRatio}
              testID="machine-usual"
              onPress={() => setMachine({ gymMachineId: view.gymMachineId, usualRatio: !view.usualRatio })}
            />
            <Text testID="machine-usual-hint" style={[styles.hint, { color: c.textMuted }]}>
              {view.usualRatio ? "Ciężary na tej maszynie liczą się 1:1 jak na zwykłej: serie trafiają do tej samej historii i trendu, bez pytania „Inna maszyna niż ostatnio”." : "Ta maszyna ma własną historię, a aplikacja sama wylicza przelicznik między maszynami."}
            </Text>
          </>
        ) : null}
        <AddMachine
          gymId={view.gymId}
          testIDPrefix="machine"
          onAdded={(id) => {
            setMachine({ gymMachineId: id, usualRatio: false });
            close();
          }}
        />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  row: { flexDirection: "row", alignItems: "center", borderWidth: 1, borderRadius: 12, paddingRight: 4 },
  rowMain: { flex: 1, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 48, paddingHorizontal: 14, paddingVertical: 10 },
  rowText: { flex: 1, fontFamily: fonts.dmSans[600], fontSize: 14, lineHeight: 20 },
  rowActions: { flexDirection: "row", gap: 2 },
  badge: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16, borderWidth: 1, borderRadius: 8, paddingHorizontal: 6, paddingVertical: 1 },
  inline: { gap: 8 },
  inlineField: { minHeight: 44 },
  hint: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, paddingHorizontal: 4, marginTop: -4 },
  error: { fontFamily: fonts.dmSans[500], fontSize: 12, lineHeight: 16 },
  confirm: { gap: 10, borderWidth: 1, borderRadius: 12, padding: 12 },
  confirmText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19 },
  confirmButtons: { flexDirection: "row", gap: 8 },
});
