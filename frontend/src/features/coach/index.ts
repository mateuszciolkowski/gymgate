import { lazyScreen } from "@/utils/lazyScreen";

export { BecomeCoachRow } from "./BecomeCoachRow";
export const CoachPanel = lazyScreen(() => import("./CoachPanel").then((m) => m.CoachPanel));
export { coachApi, useIsCoach } from "./coachApi";
export { CoachRow } from "./CoachRow";
export { CoachInviteLink } from "./CoachInviteDialog";
export { SettingsChangedCard } from "./SettingsChangedCard";
export { PlanChangedCard } from "./PlanChangedCard";
export { useCoachNotices } from "./useCoachNotices";
