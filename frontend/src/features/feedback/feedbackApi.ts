import { API_BASE } from "@/config/api";
import { ApiResponseError, apiRequest, OfflineError } from "@/utils/account";
import { localStore } from "@/utils/localStore";

export type FeedbackType = "BUG" | "IDEA" | "OTHER";

export const FEEDBACK_TYPES: Array<{ value: FeedbackType; label: string }> = [
  { value: "BUG", label: "Błąd" },
  { value: "IDEA", label: "Pomysł" },
  { value: "OTHER", label: "Inne" },
];

export const MAX_FEEDBACK_LENGTH = 2000;
// Matches the drawer footer; the PWA has no build-time version.
const PWA_VERSION = "1.0.0";
/** IndexedDB metadata key of the reports waiting for a connection (#144); wiped with the cache of another account. */
export const FEEDBACK_QUEUE_KEY = "pendingFeedback";
export const QUEUED_FEEDBACK = "Brak połączenia. Zgłoszenie zostało zapisane i wyślemy je automatycznie, gdy wrócisz online.";
const FEEDBACK_URL = `${API_BASE}/api/feedback`;

interface FeedbackBody {
  type: FeedbackType;
  message: string;
  context: { client: "pwa"; appVersion: string; platform: string; screen: string };
}

interface QueuedFeedback {
  id: string;
  body: FeedbackBody;
  createdAt: string;
  attempts: number;
}

const readQueue = async (): Promise<QueuedFeedback[]> => (await localStore.getMetadata<QueuedFeedback[]>(FEEDBACK_QUEUE_KEY)) ?? [];

/**
 * POST /api/feedback (backend/src/modules/feedback/API.md). With no connection the report is kept in IndexedDB and
 * sent when the browser is back online (#144): resolves "queued". A server error throws an Error ready to show.
 */
export async function sendFeedback(type: FeedbackType, message: string, screen: string): Promise<"sent" | "queued"> {
  const body: FeedbackBody = {
    type,
    message,
    context: { client: "pwa", appVersion: PWA_VERSION, platform: navigator.userAgent.slice(0, 200), screen },
  };
  try {
    if (navigator.onLine === false) throw new OfflineError();
    await apiRequest(FEEDBACK_URL, "POST", body);
    return "sent";
  } catch (error) {
    if (!(error instanceof OfflineError)) throw error;
    const queue = await readQueue();
    queue.push({ id: crypto.randomUUID(), body, createdAt: new Date().toISOString(), attempts: 0 });
    await localStore.setMetadata(FEEDBACK_QUEUE_KEY, queue);
    return "queued";
  }
}

let flushing: Promise<number> | null = null;

/**
 * Sends the queued reports oldest first. A report the server refuses for good (4xx other than 429) is dropped;
 * offline, 5xx and 429 keep it and stop the run until the next call. Single-flight. Returns how many were sent.
 */
export function flushQueuedFeedback(): Promise<number> {
  flushing ??= (async () => {
    let sent = 0;
    for (const item of await readQueue()) {
      let done = false;
      try {
        await apiRequest(FEEDBACK_URL, "POST", item.body);
        sent++;
        done = true;
      } catch (error) {
        const permanent = error instanceof ApiResponseError && error.status >= 400 && error.status < 500 && error.status !== 429;
        if (!permanent) {
          await updateQueue((q) => q.map((x) => (x.id === item.id ? { ...x, attempts: x.attempts + 1 } : x)));
          break;
        }
        console.warn("[feedback] queued report refused, dropped:", error.message);
        done = true;
      }
      if (done) await updateQueue((q) => q.filter((x) => x.id !== item.id));
    }
    return sent;
  })().finally(() => {
    flushing = null;
  });
  return flushing;
}

/** Re-reads the queue so a report added during a send is kept. */
async function updateQueue(change: (q: QueuedFeedback[]) => QueuedFeedback[]): Promise<void> {
  await localStore.setMetadata(FEEDBACK_QUEUE_KEY, change(await readQueue()));
}
