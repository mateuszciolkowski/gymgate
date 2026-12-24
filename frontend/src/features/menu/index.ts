import { lazyScreen } from "@/utils/lazyScreen";

export const MenuScreen = lazyScreen(() => import("./components/MenuScreen").then((m) => m.MenuScreen));
export const AccountScreen = lazyScreen(() => import("./components/AccountScreen").then((m) => m.AccountScreen));
export const TrainingSettingsScreen = lazyScreen(() => import("./components/TrainingSettingsScreen").then((m) => m.TrainingSettingsScreen));
