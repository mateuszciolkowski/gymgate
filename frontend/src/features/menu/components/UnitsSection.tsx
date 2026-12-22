import { useMemo, useState } from "react";
import { Modal } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { UnitSwitch } from "@/features/workouts/components/workout-detail/UnitSwitch";
import { useGymMachines } from "@/utils/gymMachines";
import { useGyms } from "@/utils/gyms";
import { homeGymId } from "@/utils/machineRatio";
import { unitPlaces, type UnitGroup, type UnitPlace } from "@/utils/unitPlaces";
import { parsePoundKeys } from "@/utils/weightUnit";
import { saveStatsUnit, saveWeightUnit, useStatsUnit, useWeightUnit, useWeightUnits } from "@/utils/weightUnitStore";
import { ChoiceModal } from "./ChoiceModal";
import { SettingsRow, SettingsSection } from "./SettingsRow";

const chartIcon = <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="20" x2="6" y2="13"/><line x1="12" y1="20" x2="12" y2="5"/><line x1="18" y1="20" x2="18" y2="9"/></svg>;
const machineIcon = <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6.5 6.5v11M17.5 6.5v11M3 9.5v5M21 9.5v5M6.5 12h11"/></svg>;

function PlaceRow({ title, place }: { title: string; place: UnitPlace }) {
  const unit = useWeightUnit(place.key);
  return (
    <li className="flex items-center justify-between gap-3 min-h-11">
      <span className="text-[13px] min-w-0 break-words" style={{ color: "var(--gg-text-sub)" }}>{place.label}</span>
      <UnitSwitch unit={unit} onChange={(next) => saveWeightUnit(place.key, next)} label={`${title}, ${place.label}`} />
    </li>
  );
}

/** Settings → Trening → "Jednostki" (ADR 086): the unit of statistics, and which machines are in lb. */
export function UnitsSection() {
  const { workouts, exercises } = useData();
  const { user } = useAuth();
  const gyms = useGyms();
  const machines = useGymMachines();
  const statsUnit = useStatsUnit();
  const stored = useWeightUnits();
  const [pickStats, setPickStats] = useState(false);
  // Kept as it was on opening: a place switched to kg stays on the list, so it can be switched back.
  const [open, setOpen] = useState<UnitGroup[] | null>(null);
  const groups = useMemo(
    () =>
      unitPlaces({
        keys: parsePoundKeys(stored),
        workouts,
        home: homeGymId(user?.defaultGymId ?? null, workouts),
        machines,
        gymNames: Object.fromEntries(gyms.map((g) => [g.id, g.name])),
        exerciseNames: Object.fromEntries(exercises.map((e) => [e.id, e.name])),
      }),
    [stored, workouts, exercises, user?.defaultGymId, gyms, machines],
  );

  return (
    <SettingsSection title="Jednostki">
      <SettingsRow icon={chartIcon} label="Statystyki i wykresy" desc={statsUnit === "lb" ? "Wszystko w funtach (lb)" : "Wszystko w kilogramach (kg)"} onClick={() => setPickStats(true)} />
      <SettingsRow
        icon={machineIcon}
        label="Funty na maszynach"
        desc={groups.length > 0 ? groups.map((g) => g.title).join(", ") : "Teraz wszystko wpisujesz w kg"}
        onClick={() => setOpen(groups)}
      />
      {pickStats && (
        <ChoiceModal
          title="Statystyki i wykresy"
          subtitle="W jakiej jednostce pokazywać rekordy, statystyki i wykresy. Ciężary z każdej maszyny są przeliczane na tę jedną."
          options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }] as const}
          value={statsUnit}
          onClose={() => setPickStats(false)}
          onSave={(unit) => {
            saveStatsUnit(unit);
            setPickStats(false);
          }}
        />
      )}
      {open && (
        <Modal isOpen onClose={() => setOpen(null)} title="Funty na maszynach" subtitle="W czym wpisujesz ciężar na każdej siłowni i maszynie" maxWidth="md">
          {open.length === 0 ? (
            <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
              Nic nie jest jeszcze w funtach. W treningu wybierz „Wpisz sam” i przełącz kg na lb. Ćwiczenie pojawi się tutaj ze wszystkimi swoimi siłowniami.
            </p>
          ) : (
            <div className="flex flex-col gap-4 overflow-y-auto" style={{ maxHeight: "60vh" }}>
              {open.map((g) => (
                <section key={`${g.title}|${g.places[0]!.key}`} aria-label={g.title}>
                  <h3 className="m-0 mb-1 text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>{g.title}</h3>
                  <ul className="list-none m-0 p-0 flex flex-col gap-1">
                    {g.places.map((p) => <PlaceRow key={p.key} title={g.title} place={p} />)}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </Modal>
      )}
    </SettingsSection>
  );
}
