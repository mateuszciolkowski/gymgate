import { EmptyState, ScreenHeader, SearchField } from "@/components/ui";
import { useData } from "@/contexts/data";
import { useKeptState } from "@/hooks/useKeptState";
import type { WorkoutPlan } from "@/types";
import { useAdminPlace } from "@/utils/adminPlace";
import { fuzzyMatch } from "@/utils/fuzzyMatch";
import { groupPlanDays, type PlanGroup } from "@/utils/planDays";
import { AUDIENCE_LABEL, planTabs } from "@/utils/planTabs";
import { plural } from "@/utils/plural";
import { Row } from "./Row";

/** "Gotowe plany" of the panel (ADR 132): a plan opens in its editor, and the way back leads to this list. */
export function ReadyPlans({ onEditPlan, onBack }: { onEditPlan: (plan: PlanGroup<WorkoutPlan>) => void; onBack: () => void }) {
  const { plans } = useData();
  const [query, setQuery] = useKeptState("admin.plans", "");
  useAdminPlace({ path: "Panel admina › Gotowe", name: "gotowe plany", editing: false });
  const found = groupPlanDays(planTabs(plans, "").builtin)
    .filter((g) => fuzzyMatch(g.name, query))
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title="Gotowe plany" onBack={onBack} />
      <p className="m-0 -mt-2 mb-4 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Wybierz plan, żeby go edytować. Zmianę zobaczą wszyscy.</p>
      <SearchField value={query} onChange={setQuery} placeholder="Nazwa planu" />
      <div className="flex flex-col gap-2.5 mt-4">
        {found.map((g) => (
          <Row
            key={g.key}
            label={g.name}
            desc={`${g.programId ? `${g.days.length} ${plural(g.days.length, "dzień", "dni", "dni")}` : "Jeden trening"} · ${AUDIENCE_LABEL[g.days[0]!.audience ?? "UNISEX"]}`}
            onClick={() => onEditPlan(g)}
          />
        ))}
        {found.length === 0 && <EmptyState title="Nie ma takiego planu" description="Sprawdź pisownię." />}
      </div>
    </div>
  );
}
