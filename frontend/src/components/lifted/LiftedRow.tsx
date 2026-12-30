import { bigWeight, compareLifted } from "@/utils/liftedKg";
import { ThingPicture } from "./ThingPicture";

/** The lifted kilograms in the summary of a finished workout, with the drawing at once (#660, ADR 143). Nothing without load. */
export function LiftedRow({ kg }: { kg: number }) {
  if (kg <= 0) return null;
  const { thing, text } = compareLifted(kg, "kg");
  return (
    <div data-testid="lifted-row" className="rounded-xl p-3 flex items-center gap-3.5" style={{ background: "var(--gg-surface2)" }}>
      <ThingPicture thing={thing} width={72} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="text-label font-bold" style={{ color: "var(--gg-text-muted)" }}>Podniesione kilogramy</div>
        <div className="font-barlow font-extrabold text-[22px] leading-tight num-tabular" style={{ color: "var(--gg-text)" }}>{bigWeight(kg, "kg")}</div>
        <div className="text-[13px] leading-snug" style={{ color: "var(--gg-text-sub)" }}>{text}</div>
      </div>
    </div>
  );
}
