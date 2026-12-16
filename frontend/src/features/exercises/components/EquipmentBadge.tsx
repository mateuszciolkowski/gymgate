import { equipmentLabel } from "@/utils/muscles";

/** Small pill with the exercise's equipment next to its name (ADR 029); nothing when not set. */
export function EquipmentBadge({ equipment }: { equipment?: string | null }) {
  if (!equipment) return null;
  return (
    <span
      className="inline-block align-middle text-[12px] font-semibold px-2 py-0.5 rounded-lg ml-1.5 whitespace-nowrap"
      style={{ color: "var(--gg-text-muted)", background: "var(--gg-surface2)", fontFamily: "'DM Sans', sans-serif" }}
    >
      {equipmentLabel(equipment)}
    </span>
  );
}
