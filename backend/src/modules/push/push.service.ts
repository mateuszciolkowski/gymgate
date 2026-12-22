import { createECDH, createPrivateKey, type KeyObject } from "node:crypto";
import jwt from "jsonwebtoken";
import { appUrl } from "../../common/mailer.js";
import * as repo from "./push.repository.js";

/**
 * Phone notifications (ADR 075): Web Push without a body. The push service gets an empty signal, and the text is fixed
 * in the PWA's service worker, so nobody on the way learns whose plan changed or how.
 */

/** A phone that was off gets the signal within this time; the message itself waits in the app anyway. */
const TTL_SECONDS = 3 * 24 * 60 * 60;
const TIMEOUT_MS = 10_000;

interface Keys {
  privateKey: KeyObject;
  publicKey: string;
}

let cached: { raw: string; keys: Keys | null } | null = null;

/** From VAPID_PRIVATE_KEY (32 bytes, base64url); the public half follows from it. null = notifications are off. */
function vapidKeys(): Keys | null {
  const raw = process.env.VAPID_PRIVATE_KEY ?? "";
  if (cached?.raw === raw) return cached.keys;
  let keys: Keys | null = null;
  if (raw) {
    try {
      if (Buffer.from(raw, "base64url").length !== 32) throw new Error("length");
      const ecdh = createECDH("prime256v1");
      ecdh.setPrivateKey(Buffer.from(raw, "base64url"));
      const pub = ecdh.getPublicKey();
      const part = (from: number, to: number) => pub.subarray(from, to).toString("base64url");
      const jwk = { kty: "EC", crv: "P-256", d: raw, x: part(1, 33), y: part(33, 65) };
      keys = { privateKey: createPrivateKey({ key: jwk, format: "jwk" }), publicKey: pub.toString("base64url") };
    } catch {
      console.error("[Push] VAPID_PRIVATE_KEY is not a valid key: notifications are off"); // never the value
    }
  }
  cached = { raw, keys };
  return keys;
}

export const getPublicKey = () => ({ publicKey: vapidKeys()?.publicKey ?? null });
export const addDevice = (userId: string, address: string) => repo.saveDevice(userId, address);
export const removeDevice = (userId: string, address: string) => repo.removeDevice(userId, address);

async function signal(address: string, { privateKey, publicKey }: Keys): Promise<void> {
  const { origin, hostname } = new URL(address);
  const token = jwt.sign({}, privateKey, { algorithm: "ES256", audience: origin, subject: appUrl(), expiresIn: "12h" });
  try {
    const res = await fetch(address, {
      method: "POST",
      redirect: "error", // the address was checked, its redirects were not
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { TTL: String(TTL_SECONDS), Urgency: "high", Authorization: `vapid t=${token}, k=${publicKey}` },
    });
    if (res.status === 404 || res.status === 410) await repo.forgetAddress(address);
    else if (!res.ok) console.error(`[Push] ${hostname} answered ${res.status}`);
  } catch (error) {
    console.error(`[Push] ${hostname} failed: ${error instanceof Error ? error.name : "unknown"}`);
  }
}

/** Tells the trainee's devices to look into the app. Never waited for and never throws: the plan is already saved. */
export function signalPlanChange(userId: string): void {
  const keys = vapidKeys();
  if (!keys) return;
  void repo
    .webAddresses(userId)
    .then((addresses) => Promise.all(addresses.map((a) => signal(a, keys))))
    .catch((error) => console.error("[Push] signal failed:", error instanceof Error ? error.name : "unknown"));
}
