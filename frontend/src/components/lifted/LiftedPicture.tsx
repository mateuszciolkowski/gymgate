import type { CSSProperties } from "react";
import { bigWeight, compareLifted, type ThingId } from "@/utils/liftedKg";
import type { WeightUnit } from "@/utils/weightUnit";
import { ThingPicture } from "./ThingPicture";

/** The lifted kilograms as one number, one drawing and one sentence (#598, ADR 119); without `thing` the heaviest one outweighed. */
export function LiftedPicture({ kg, unit, thing: id }: { kg: number; unit: WeightUnit; thing?: ThingId }) {
  const { thing, text, note } = compareLifted(kg, unit, id);
  const total = bigWeight(kg, unit);
  return (
    <div data-testid="lifted-picture" className="flex flex-col items-center text-center">
      <p className="font-barlow font-black text-[36px] leading-none num-tabular m-0" style={{ color: "var(--gg-text)" }}><span className="sr-only">{total}</span>
        <span key={total} aria-hidden="true" className="block overflow-hidden">
          {[...total].map((c, i) => <span key={i} className="gg-digit" style={{ "--i": i } as CSSProperties}>{c}</span>)}
        </span>
      </p>
      <ThingPicture thing={thing} width={232} className="my-4" />
      <p className="text-[17px] font-bold leading-snug m-0" style={{ color: "var(--gg-text)" }}>{text}</p>
      <p className="text-[13px] mt-1 mb-0" style={{ color: "var(--gg-text-sub)" }}>{note}</p>
    </div>
  );
}
