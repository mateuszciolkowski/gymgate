import { lazyScreen } from "@/utils/lazyScreen";

export const PlansScreen = lazyScreen(() => import("./components/PlansScreen").then((m) => m.PlansScreen));
export const PlanEditScreen = lazyScreen(() => import("./components/PlanEditScreen").then((m) => m.PlanEditScreen));
export const PlanFormScreen = lazyScreen(() => import("./components/PlanFormScreen").then((m) => m.PlanFormScreen));
export * from "./planDraft";
export { copyBuiltInPlan, startWorkoutFromPlan } from "./startFromPlan";
export { planVersionLabel, workoutPlanVersionOf } from "./planVersion";
export const PlanWorkspace = lazyScreen(() => import("./components/PlanWorkspace").then((m) => m.PlanWorkspace));
