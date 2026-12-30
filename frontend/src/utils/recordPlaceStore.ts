import { useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import type { Workout } from "@/types";
import { useGymMachines } from "./gymMachines";
import { recordPlace, type RecordPlace } from "./workoutSummary";

/** Home gym and machines of the signed-in user, for the records of exercises on machines (ADR 162). */
export function useRecordPlace(workouts: Workout[]): RecordPlace {
  const machines = useGymMachines();
  const defaultGymId = useAuth().user?.defaultGymId ?? null;
  return useMemo(() => recordPlace(defaultGymId, workouts, machines), [defaultGymId, workouts, machines]);
}
