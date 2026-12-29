import { useState } from "react";
import { saveStatsUnit, useStatsUnit } from "@/utils/weightUnitStore";
import { ChoiceModal } from "./ChoiceModal";
import { SettingsRow, SettingsSection } from "./SettingsRow";

const chartIcon = <svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="6" y1="20" x2="6" y2="13"/><line x1="12" y1="20" x2="12" y2="5"/><line x1="18" y1="20" x2="18" y2="9"/></svg>;

/** Settings → Trening → "Jednostki" (ADR 086): the unit of statistics. A machine is switched where its set is typed (ADR 137). */
export function UnitsSection() {
  const statsUnit = useStatsUnit();
  const [pickStats, setPickStats] = useState(false);

  return (
    <SettingsSection title="Jednostki">
      <SettingsRow icon={chartIcon} label="Statystyki" desc={statsUnit === "lb" ? "Funty (lb)" : "Kilogramy (kg)"} onClick={() => setPickStats(true)} />
      {pickStats && (
        <ChoiceModal
          title="Jednostka w statystykach"
          subtitle="Przeliczamy na nią wszystkie ciężary"
          options={[{ value: "kg", label: "kg" }, { value: "lb", label: "lb" }] as const}
          value={statsUnit}
          onClose={() => setPickStats(false)}
          onSave={(unit) => {
            saveStatsUnit(unit);
            setPickStats(false);
          }}
        />
      )}
    </SettingsSection>
  );
}
