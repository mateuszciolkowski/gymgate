import { useState } from "react";
import { useTheme } from "@/theme";
import { Icon } from "@/ui";
import { ChoiceModal } from "./ChoiceModal";
import { Row } from "./SettingsRow";
import { saveStatsUnit, useStatsUnit } from "./weightUnitStore";

const UNITS = [
  { value: "kg", label: "kg" },
  { value: "lb", label: "lb" },
] as const;

/** The unit of statistics (ADR 086, PWA StatsUnitRow). A machine is switched where its set is typed (ADR 137). */
export function StatsUnitRow() {
  const { theme } = useTheme();
  const c = theme.colors;
  const statsUnit = useStatsUnit();
  const [pickStats, setPickStats] = useState(false);

  return (
    <>
      <Row testID="settings-stats-unit" icon={<Icon name="stats" color={c.textSub} />} label="Jednostka w statystykach" desc={statsUnit === "lb" ? "Funty (lb)" : "Kilogramy (kg)"} onPress={() => setPickStats(true)} />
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
    </>
  );
}
