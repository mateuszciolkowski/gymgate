import { useState } from "react";
import { Button, EmptyState, SearchField } from "@/components/ui";
import { useData } from "@/contexts/data";
import { NewPlanModal } from "@/features/plans/components/NewPlanModal";
import { useKeptState } from "@/hooks/useKeptState";
import type { WorkoutPlan } from "@/types";
import { fuzzyMatch } from "@/utils/fuzzyMatch";
import { groupPlanDays, type PlanGroup } from "@/utils/planDays";
import { AUDIENCE_LABEL, planTabs } from "@/utils/planTabs";
import { plural } from "@/utils/plural";
import { Row } from "./Row";

/** "Plany" of the admin (ADR 132): a plan opens in its editor, and the way back leads to this list. */
export function ReadyPlans({ onEditPlan, onCreatePlan }: { onEditPlan: (plan: PlanGroup<WorkoutPlan>) => void; onCreatePlan: (name: string) => void }) {
  const { plans } = useData();
  const [query, setQuery] = useKeptState("admin.plans", "");
  const [creating, setCreating] = useState(false);
  const ready = planTabs(plans, "").builtin;
  const found = groupPlanDays(ready)
    .filter((g) => fuzzyMatch(g.name, query))
    .sort((a, b) => a.name.localeCompare(b.name, "pl"));
  return (
    <>
      <p className="m-0 -mt-2 mb-4 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Wybierz plan, żeby go edytować. Zmianę zobaczą wszyscy.</p>
      <Button variant="secondary" fullWidth className="mb-3" onClick={() => setCreating(true)}>+ Nowy gotowy plan</Button>
      <SearchField value={query} onChange={setQuery} placeholder="Szukaj planu" />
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
      {creating && <NewPlanModal title="Nowy gotowy plan" own={ready} onCreate={onCreatePlan} onClose={() => setCreating(false)} />}
    </>
  );
}
