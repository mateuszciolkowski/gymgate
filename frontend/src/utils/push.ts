import { API_BASE } from "@/config/api";
import { apiRequest } from "@/utils/account";

/**
 * Phone notifications about a coach's change (ADR 075): Web Push with no content; the text is in `public/push-sw.js`.
 * One browser has one subscription, so it always belongs to the person who turned it on here last.
 */

const OWNER_KEY = "gymgate_push_owner";
const UNSUBSCRIBE_MS = 3000;

/** "install" = an iPhone in Safari: Apple allows notifications only from the home screen. */
export type PushState = "unsupported" | "install" | "blocked" | "off" | "on";

const toBytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const isSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/** undefined = no service worker here (e.g. the dev server). */
const manager = async () => (await navigator.serviceWorker.getRegistration())?.pushManager;
const current = async () => (isSupported() ? ((await (await manager())?.getSubscription()) ?? null) : null);

function isForKey(subscription: PushSubscription, key: string): boolean {
  const used = subscription.options.applicationServerKey;
  const wanted = toBytes(key);
  return !!used && used.byteLength === wanted.length && new Uint8Array(used).every((b, i) => b === wanted[i]);
}

/** Ends the subscription here; the push service then refuses the address and the server drops it. Never throws or hangs. */
async function silence(subscription: PushSubscription): Promise<void> {
  localStorage.removeItem(OWNER_KEY);
  await Promise.race([subscription.unsubscribe().catch(() => false), new Promise((r) => setTimeout(r, UNSUBSCRIBE_MS))]);
}

const giveAddress = (subscription: PushSubscription) => apiRequest(`${API_BASE}/api/push/devices`, "POST", { address: subscription.endpoint });

/** The server's public key; null = this server sends no notifications. */
export const pushKey = async () => (await apiRequest<{ publicKey: string | null }>(`${API_BASE}/api/push/key`, "GET")).publicKey;

export async function pushState(userId: string, key: string | null): Promise<PushState> {
  if (!key) return "unsupported";
  if (!isSupported()) return isIos() && !window.matchMedia("(display-mode: standalone)").matches ? "install" : "unsupported";
  if (!(await manager())) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  const subscription = await current();
  return subscription && isForKey(subscription, key) && localStorage.getItem(OWNER_KEY) === userId ? "on" : "off";
}

/** Call it straight from a tap: Safari refuses the permission question otherwise. Refusing the question is not an error. */
export async function turnPushOn(userId: string, key: string): Promise<void> {
  if ((await Notification.requestPermission()) !== "granted") return;
  const push = await manager();
  if (!push) throw new Error("Powiadomienia działają dopiero po ponownym otwarciu aplikacji.");
  const old = await push.getSubscription();
  if (old && !isForKey(old, key)) await silence(old);
  const subscription = await push.subscribe({ userVisibleOnly: true, applicationServerKey: toBytes(key) }).catch(() => {
    throw new Error("Nie udało się włączyć powiadomień. Sprawdź internet i spróbuj ponownie."); // the browser's own text is English
  });
  try {
    await giveAddress(subscription);
  } catch (error) {
    await silence(subscription);
    throw error;
  }
  localStorage.setItem(OWNER_KEY, userId);
}

export async function turnPushOff(): Promise<void> {
  const subscription = await current().catch(() => null);
  if (!subscription) return;
  // Not waited for: this device is silenced below also when the server does not answer.
  void apiRequest(`${API_BASE}/api/push/devices/remove`, "POST", { address: subscription.endpoint }).catch(() => undefined);
  await silence(subscription);
}

/**
 * When somebody signs in or opens the app. Ends notifications another account left on this device (its session expired,
 * or the account is gone: null). The owner's address is given again: the server may have lost it, or the browser changed it.
 */
export async function keepPushDeviceFor(userId: string | null): Promise<void> {
  const subscription = await current().catch(() => null);
  if (!subscription) return;
  if (!userId || localStorage.getItem(OWNER_KEY) !== userId) await silence(subscription);
  else await giveAddress(subscription).catch(() => undefined);
}
