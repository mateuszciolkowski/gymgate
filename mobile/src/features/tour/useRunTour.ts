import { useRouter } from "expo-router";
import { getActiveWorkoutId } from "@/db/repositories";
import { topicTab, tourRun, type TourTopic } from "@/domain/tour";
import { saveTourSeen } from "@/features/settings/progressionStore";
import { useDb } from "@/providers";
import { tourChanged } from "./tourStore";

/** "Samouczek" in the side menu (ADR 116): starts the chosen tutorial. The workout one goes straight to a workout in progress. */
export function useRunTour(): (topic: TourTopic) => void {
  const router = useRouter();
  const { db, userId } = useDb();
  return (topic) => {
    saveTourSeen(userId, tourRun(topic));
    tourChanged();
    const id = topic === "workout" ? getActiveWorkoutId(db) : null;
    if (id) router.navigate({ pathname: "/workout/[id]", params: { id } });
    else router.navigate(`/${topicTab(topic)}`);
  };
}
