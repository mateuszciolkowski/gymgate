import { useLocalSearchParams } from "expo-router";
import { ProgramEditScreen } from "@/features/plans";

export default function ProgramEdit() {
  const { programId } = useLocalSearchParams<{ programId: string }>();
  return <ProgramEditScreen programId={programId} />;
}
