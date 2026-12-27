import { bigWeight, compareLifted, type ThingId } from "@/utils/liftedKg";
import { THING_SHAPES } from "@/utils/thingShapes";
import type { WeightUnit } from "@/utils/weightUnit";

/** The lifted kilograms as one number, one drawing and one sentence (#598, ADR 119); without `thing` the heaviest one outweighed. */
export function LiftedPicture({ kg, unit, thing: id }: { kg: number; unit: WeightUnit; thing?: ThingId }) {
  const { thing, text, note } = compareLifted(kg, unit, id);
  return (
    <div data-testid="lifted-picture" className="flex flex-col items-center text-center">
      <p className="font-barlow font-black text-[36px] leading-none num-tabular m-0" style={{ color: "var(--gg-text)" }}>{bigWeight(kg, unit)}</p>
      <svg viewBox="0 0 64 48" width="176" height="132" fill="var(--gg-a1)" fillRule="evenodd" aria-hidden="true" className="my-5">
        <path d={THING_SHAPES[thing]} />
      </svg>
      <p className="text-[17px] font-bold leading-snug m-0" style={{ color: "var(--gg-text)" }}>{text}</p>
      <p className="text-[13px] mt-1 mb-0" style={{ color: "var(--gg-text-sub)" }}>{note}</p>
    </div>
  );
}
