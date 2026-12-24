import { lazyScreen } from "@/utils/lazyScreen";

export const StatsScreen = lazyScreen(() => import("./components/StatsScreen").then((m) => m.StatsScreen));
export const GymWeightsScreen = lazyScreen(() => import("./components/GymWeightsScreen").then((m) => m.GymWeightsScreen));
export const StatsExerciseDetailScreen = lazyScreen(() => import("./components/StatsExerciseDetailScreen").then((m) => m.StatsExerciseDetailScreen));
