import { parseBodyWeights, type BodyWeight } from "@/domain/bodyWeight";
import { formatNumber } from "@/domain/numberFormat";
import { getProfile } from "@/db/repositories";
import { useDbQuery } from "@/providers";

export const kgText = (kg: number): string => `${formatNumber(kg, 1)} kg`;

/** The log of the signed-in account (ADR 038). */
export const useBodyWeights = (): BodyWeight[] => parseBodyWeights(useDbQuery(getProfile)?.bodyWeights);
