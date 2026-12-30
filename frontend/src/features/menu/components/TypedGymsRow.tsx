import { useMemo, useState } from "react";
import { Modal } from "@/components/ui";
import { useData } from "@/contexts/data";
import { GymPicker } from "@/features/gyms/GymPicker";
import { sendQueuedGym, type GymChoice } from "@/utils/gyms";
import { workoutsWord } from "@/utils/plural";
import { showToast } from "@/utils/toast";
import { typedGyms, type TypedGym } from "@/utils/typedGyms";
import { SettingsRow } from "./SettingsRow";

const pinIcon = <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s-7-6.2-7-11a7 7 0 0114 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/></svg>;

/** A name typed by hand, then the gym from the list that its workouts get. */
function TypedGymsModal({ typed, onClose }: { typed: TypedGym[]; onClose: () => void }) {
  const { updateWorkout } = useData();
  const [picked, setPicked] = useState<TypedGym | null>(null);
  const [saving, setSaving] = useState(false);

  const link = async ({ ids }: TypedGym, gym: GymChoice) => {
    setSaving(true);
    try {
      await sendQueuedGym(gym.gymId).catch(() => {});
      // One after another: each is a change of its own, so an interrupted run keeps what was linked.
      for (const id of ids) await updateWorkout(id, { gymId: gym.gymId, gymName: gym.gymName });
      showToast(`Połączono: ${ids.length} ${workoutsWord(ids.length)}`);
      if (typed.length <= 1) onClose();
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Nie udało się połączyć siłowni");
    }
    setSaving(false);
    setPicked(null);
  };

  return (
    <Modal isOpen onClose={onClose} onBack={picked && !saving ? () => setPicked(null) : undefined} title={picked ? picked.name : "Połącz siłownie"} subtitle={picked ? "Która to siłownia?" : "Nazwy wpisane ręcznie"}>
      {saving ? (
        <p role="status" className="m-0 py-6 text-center text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          Łączę treningi
        </p>
      ) : picked ? (
        <GymPicker value={{ gymId: null, gymName: "" }} onPick={(gym) => void link(picked, gym)} />
      ) : (
        <div className="flex flex-col gap-2 max-h-[60dvh] overflow-y-auto">
          {typed.map((g) => (
            <SettingsRow key={g.name} icon={pinIcon} label={g.name} desc={`${g.ids.length} ${workoutsWord(g.ids.length)}`} onClick={() => setPicked(g)} />
          ))}
        </div>
      )}
    </Modal>
  );
}

/** "Połącz siłownie" (#633, ADR 148): only while there are workouts with a gym typed by hand. */
export function TypedGymsRow() {
  const { workouts } = useData();
  const typed = useMemo(() => typedGyms(workouts), [workouts]);
  const [isOpen, setIsOpen] = useState(false);
  if (typed.length === 0) return null;
  return (
    <>
      <SettingsRow icon={pinIcon} label="Połącz siłownie" desc={`Wpisane ręcznie: ${typed.length}`} onClick={() => setIsOpen(true)} />
      {isOpen && <TypedGymsModal typed={typed} onClose={() => setIsOpen(false)} />}
    </>
  );
}
