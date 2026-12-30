import { useMemo, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { updateWorkout, workoutGyms } from "@/db/repositories";
import { workoutsWord } from "@/domain/formatters";
import { typedGyms, type TypedGym } from "@/domain/typedGyms";
import { GymPicker } from "@/features/gyms/GymPicker";
import { useAction, useDbQuery } from "@/providers";
import { useTheme } from "@/theme";
import { Icon, Modal } from "@/ui";
import { showToast } from "@/ui/toast";
import { Row } from "./SettingsRow";

/** "Połącz siłownie" (#633, ADR 148, PWA TypedGymsRow): only while there are workouts with a gym typed by hand. */
export function TypedGymsRow() {
  const c = useTheme().theme.colors;
  const act = useAction();
  const workouts = useDbQuery(workoutGyms);
  const typed = useMemo(() => typedGyms(workouts), [workouts]);
  const [isOpen, setIsOpen] = useState(false);
  const [picked, setPicked] = useState<TypedGym | null>(null);
  if (typed.length === 0) return null;
  const icon = <Icon name="dumbbell" color={c.textSub} />;
  const close = () => {
    setPicked(null);
    setIsOpen(false);
  };
  return (
    <>
      <Row testID="settings-typed-gyms" icon={icon} label="Połącz siłownie" desc={`Wpisane ręcznie: ${typed.length}`} onPress={() => setIsOpen(true)} />
      <Modal isOpen={isOpen} onClose={close} onBack={picked ? () => setPicked(null) : undefined} title={picked ? picked.name : "Połącz siłownie"} subtitle={picked ? "Która to siłownia?" : "Nazwy wpisane ręcznie"}>
        {picked ? (
          <GymPicker
            value={{ gymId: null, gymName: "" }}
            onPick={({ gymId, gymName }) => {
              act((ctx) => picked.ids.forEach((id) => updateWorkout(ctx, id, { gymId, gymName })));
              // The toast would be hidden behind the window.
              close();
              showToast(`Połączono: ${picked.ids.length} ${workoutsWord(picked.ids.length)}`);
            }}
          />
        ) : (
          <ScrollView style={styles.scroll}>
            <View style={styles.list}>
              {typed.map((g, i) => (
                <Row key={g.name} testID={`typed-gym-${i}`} icon={icon} label={g.name} desc={`${g.ids.length} ${workoutsWord(g.ids.length)}`} onPress={() => setPicked(g)} />
              ))}
            </View>
          </ScrollView>
        )}
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({ scroll: { maxHeight: 420 }, list: { gap: 8 } });
