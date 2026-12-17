import { StyleSheet, Text, View } from "react-native";
import { setItemMachine } from "@/db/repositories";
import { formatNumber } from "@/domain/numberFormat";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, guardWrite } from "@/ui";
import type { ItemMachineView } from "./machineContext";

/** Weight help on a machine without own recent sessions (#304, spec "Hint"); no ratios or "przelicznik" in the copy. */
export function MachineHint({
  number,
  itemId,
  view,
  onFill,
  onDismiss,
}: {
  number: number;
  itemId: string;
  view: ItemMachineView & { hint: NonNullable<ItemMachineView["hint"]> };
  onFill: (weight: number) => void;
  onDismiss: () => void;
}) {
  const act = useAction();
  const { theme } = useTheme();
  const { hint, referenceWeight, referenceLabel } = view;
  const onUsual = () => guardWrite(() => act((ctx) => setItemMachine(ctx, itemId, { gymMachineId: view.gymMachineId, usualRatio: true })));
  const c = theme.colors;
  const text =
    hint.kind === "sure"
      ? `Na tej maszynie to ok. ${formatNumber(hint.weight)} kg — tyle co Twoje ${formatNumber(referenceWeight ?? 0)} kg na ${referenceLabel}.`
      : hint.kind === "rough"
        ? `Ta maszyna ma inne przełożenie. Spróbuj ok. ${formatNumber(hint.min)}–${formatNumber(hint.max)} kg i dobierz.`
        : "Ta maszyna może mieć inne przełożenie niż zwykle. Zacznij lżej i dobierz ciężar.";
  return (
    <View testID={`item-machine-hint-${number}`} style={[styles.box, { backgroundColor: c.surface2, borderColor: c.a1 }]}>
      <Text style={[styles.text, { color: c.textSub }]}>{text}</Text>
      {hint.kind === "sure" ? (
        <View style={styles.buttons}>
          <Button size="sm" testID={`item-machine-fill-${number}`} onPress={() => onFill(hint.weight)}>
            {`Wpisz ${formatNumber(hint.weight)} kg`}
          </Button>
        </View>
      ) : null}
      {hint.kind === "unknown" ? (
        <View style={styles.buttons}>
          <Button size="sm" variant="secondary" testID={`item-machine-usual-${number}`} onPress={onUsual}>
            Takie samo jak zwykle
          </Button>
          <Button size="sm" variant="ghost" testID={`item-machine-other-${number}`} onPress={onDismiss}>
            Inne — dobiorę
          </Button>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginBottom: 12, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, borderWidth: 1, gap: 8 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  buttons: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
});
