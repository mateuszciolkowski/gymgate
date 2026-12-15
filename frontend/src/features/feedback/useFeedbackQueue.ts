import { useEffect } from "react";
import { flushQueuedFeedback } from "./feedbackApi";

/** Sends the reports written offline when the app is (back) online and after each successful sync (#144). */
export function useFeedbackQueue(isOnline: boolean, lastSync: number): void {
  useEffect(() => {
    if (isOnline) void flushQueuedFeedback().catch((e) => console.warn("[feedback] flush failed:", e));
  }, [isOnline, lastSync]);
}
