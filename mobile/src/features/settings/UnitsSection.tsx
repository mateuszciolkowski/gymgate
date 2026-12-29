import { useState } from "react";
import { useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ChoiceModal } from "./ChoiceModal";
import { Row, SettingsSection } from "./SettingsRow";
import { saveStatsUnit, useStatsUnit } from "./weightUnitStore";

const UNITS = [
  { value: "kg", label: "kg" },
  { value: "lb", label: "lb" },
] as const;

/** Settings → Trening → "Jednostki" (ADR 086, PWA UnitsSection): the unit of statistics. A machine is switched where its set is typed (ADR 137). */
export function UnitsSection() {
  const { theme } = useTheme();
  const c = theme.colors;
  const statsUnit = useStatsUnit();
  const [pickStats, setPickStats] = useState(false);

  return (
    <SettingsSection title="Jednostki">
      <Row testID="settings-stats-unit" icon={<Icon name="stats" color={c.textSub} />} label="Statystyki" desc={statsUnit === "lb" ? "Funty (lb)" : "Kilogramy (kg)"} onPress={() => setPickStats(true)} />
      {pickStats ? (
        <ChoiceModal
          title="Jednostka w statystykach"
          subtitle="Przeliczamy na nią wszystkie ciężary"
          options={UNITS}
          value={statsUnit}
          testIDPrefix="stats-unit"
          onClose={() => setPickStats(false)}
          onSave={(unit) => {
            saveStatsUnit(unit);
            setPickStats(false);
          }}
        />
      ) : null}
    </SettingsSection>
  );
}
