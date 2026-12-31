import { lazyScreen } from "@/utils/lazyScreen";

export const MyMachinesScreen = lazyScreen(() => import("./MyMachinesScreen").then((m) => m.MyMachinesScreen));
