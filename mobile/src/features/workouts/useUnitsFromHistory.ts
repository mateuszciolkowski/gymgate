import { useCallback, useEffect } from "react";
import { completedStatsKey, getProfile, loadCompletedForStats } from "@/db/repositories";
import type { Db } from "@/db/types";
import { homeGymId } from "@/domain/machineRatio";
import { unitsFromHistory } from "@/domain/weightUnit";
import { setUnitsFromHistory } from "@/features/settings/weightUnitStore";
import { useDb, useDbQuery } from "@/providers";

/** Keeps the units read from the finished workouts (ADR 137) up to date. Mount once (app shell); a set in progress reads nothing. */
export function useUnitsFromHistory(): void {
  const { db } = useDb();
  const key = useDbQuery(useCallback((d: Db) => completedStatsKey(d), []));
  const defaultGym = useDbQuery(useCallback((d: Db) => getProfile(d)?.defaultGymId ?? null, []));
  useEffect(() => {
    const workouts = loadCompletedForStats(db);
    setUnitsFromHistory(unitsFromHistory(workouts, homeGymId(defaultGym, workouts)));
  }, [db, key, defaultGym]);
}
