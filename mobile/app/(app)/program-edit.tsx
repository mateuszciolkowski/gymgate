import { useLocalSearchParams } from "expo-router";
import { ProgramEditScreen } from "@/features/plans";

export default function ProgramEdit() {
  // `programName` (ADR 070): a new plan from "+ Nowy plan", not saved until its first day is.
  const { programId, programName } = useLocalSearchParams<{ programId: string; programName?: string }>();
  return <ProgramEditScreen programId={programId} draftName={programName} />;
}
