import { lazyScreen } from "@/utils/lazyScreen";

export const AdminPanel = lazyScreen(() => import("./AdminPanel").then((m) => m.AdminPanel));
