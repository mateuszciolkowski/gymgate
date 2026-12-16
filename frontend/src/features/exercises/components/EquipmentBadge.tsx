import { DumbbellIcon } from "@/components/icons";
import { equipmentLabel } from "@/utils/muscles";

/** Outlined line with the exercise's equipment, under its name (ADR 029); nothing when not set. */
export function EquipmentBadge({ equipment }: { equipment?: string | null }) {
  if (!equipment) return null;
  return (
    <span
      className="flex w-fit items-center gap-1 mt-1 text-[12px] font-semibold px-2 py-0.5 whitespace-nowrap"
      style={{ color: "var(--gg-text-muted)", background: "transparent", border: "1px solid var(--gg-border)", borderRadius: "var(--gg-radius-sm)", fontFamily: "'DM Sans', sans-serif" }}
    >
      <DumbbellIcon className="w-3.5 h-3.5 shrink-0" />
      {equipmentLabel(equipment)}
    </span>
  );
}
