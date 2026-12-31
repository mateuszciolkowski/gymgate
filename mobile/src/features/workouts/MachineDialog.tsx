import { StyleSheet, Text, View } from "react-native";
import { setItemMachine } from "@/db/repositories";
import type { ChainMachine } from "@/domain/machineSetups";
import { weightText, type WeightUnit } from "@/domain/weightUnit";
import { useAction } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, guardWrite } from "@/ui";

/** One question about the machine inside the exercise card, answered once per item (PWA MachineDialog). */
function Question({ number, itemId, id, title, text, no, same, even = false, onDecide }: { number: number; itemId: string; id: string; title: string; text?: string; no: string; same: ChainMachine["same"]; /** Neither answer stands out. */ even?: boolean; onDecide: (decision: "usual" | "self") => void }) {
  const act = useAction();
  const { theme } = useTheme();
  const yes = () => {
    guardWrite(() => act((ctx) => setItemMachine(ctx, itemId, same)));
    onDecide("usual");
  };
  return (
    <View testID={`${id}-${number}`} style={[styles.chain, even && styles.even, { backgroundColor: theme.colors.surface2 }]}>
      <Text accessibilityRole="header" style={[styles.chainTitle, { color: theme.colors.text }]}>{title}</Text>
      {text ? <Text style={[styles.chainText, { color: theme.colors.textSub }]}>{text}</Text> : null}
      <View style={styles.chainButtons}>
        <View style={styles.half}>
          <Button fullWidth size="lg" variant={even ? "secondary" : "primary"} testID={`${id}-same-${number}`} onPress={yes}>Tak</Button>
        </View>
        <View style={styles.half}>
          <Button fullWidth size="lg" variant="secondary" testID={`${id}-other-${number}`} onPress={() => onDecide("self")}>{no}</Button>
        </View>
      </View>
    </View>
  );
}

/** "Ta sama maszyna?" in place of the set buttons, the first time at another branch of a chain (ADR 155). `unit`: how the machine there is measured. */
export function ChainQuestion({ number, itemId, chain, unit, onDecide }: { number: number; itemId: string; chain: ChainMachine; unit: WeightUnit; onDecide: (decision: "usual" | "self") => void }) {
  return <Question number={number} itemId={itemId} id="item-chain" title="Ta sama maszyna?" text={`${chain.from}: ostatnio ${weightText(chain.weight, unit)}`} no="Nie, inna" same={chain.same} onDecide={onDecide} />;
}

/** Asked after the first sets on a new machine, when they were close to the usual ones (ADR 166); the next set does not wait for it. */
export function SameQuestion({ number, itemId, place, gymMachineId, onDecide }: { number: number; itemId: string; place: string; gymMachineId: string | null; onDecide: (decision: "usual" | "self") => void }) {
  return <Question number={number} itemId={itemId} id="item-same" title={`Jest tu tak samo ciężko jak ${place}?`} no="Nie" even same={{ gymMachineId, usualRatio: true }} onDecide={onDecide} />;
}

const styles = StyleSheet.create({
  chain: { marginTop: 12, borderRadius: 12, padding: 16 },
  even: { marginBottom: 14 },
  chainTitle: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
  chainText: { fontFamily: fonts.dmSans[400], fontSize: 14, lineHeight: 20, marginTop: 4 },
  chainButtons: { flexDirection: "row", gap: 10, marginTop: 12 },
  half: { flex: 1 },
});
