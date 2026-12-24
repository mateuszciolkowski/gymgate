import { lazyScreen } from "@/utils/lazyScreen";

export { BodyWeightDialog } from "./components/BodyWeightDialog";
export const BodyWeightScreen = lazyScreen(() => import("./components/BodyWeightScreen").then((m) => m.BodyWeightScreen));
export { scaleIcon } from "./components/scaleIcon";
export { useBodyWeight } from "./useBodyWeight";
