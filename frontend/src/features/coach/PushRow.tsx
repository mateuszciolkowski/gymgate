import { useEffect, useState } from "react";
import { Button, Modal } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { SettingsRow } from "@/features/menu/components/SettingsRow";
import { pushKey, pushState, turnPushOff, turnPushOn, type PushState } from "@/utils/push";
import { showToast } from "@/utils/toast";
import { message } from "./coachText";

const DESC: Record<Exclude<PushState, "unsupported">, string> = {
  on: "Włączone",
  off: "Wyłączone",
  blocked: "Zablokowane w przeglądarce",
  install: "Najpierw dodaj GymGate do ekranu",
};

/**
 * Ustawienia → "Powiadomienia o zmianach planu" (ADR 075), for somebody with a coach; without one only while on, so it
 * can be turned off. Nothing is asked before a tap.
 */
export function PushRow({ hasCoach }: { hasCoach: boolean }) {
  const userId = useAuth().user?.id ?? "";
  const [key, setKey] = useState<string | null>(null);
  const [state, setState] = useState<PushState>("unsupported");
  const [busy, setBusy] = useState(false);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    let shown = true;
    pushKey()
      .then(async (k) => {
        const s = await pushState(userId, k);
        if (!shown) return;
        setKey(k);
        setState(s);
      })
      .catch(() => undefined); // offline: the row waits for the next visit
    return () => {
      shown = false;
    };
  }, [userId]);

  // Back from the browser's settings, where the permission may have changed.
  useEffect(() => {
    if (!key) return;
    const reread = () => void pushState(userId, key).then(setState);
    document.addEventListener("visibilitychange", reread);
    return () => document.removeEventListener("visibilitychange", reread);
  }, [userId, key]);

  if (state === "unsupported" || !key || (!hasCoach && state !== "on")) return null;
  const tap = async () => {
    if (state === "install" || state === "blocked") return setHelp(true);
    if (busy) return;
    setBusy(true);
    try {
      await (state === "on" ? turnPushOff() : turnPushOn(userId, key));
    } catch (e) {
      showToast(message(e));
    }
    setState(await pushState(userId, key));
    setBusy(false);
  };

  return (
    <>
      <SettingsRow
        icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 00-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 01-3.4 0"/></svg>}
        label="Powiadomienia o zmianach planu"
        desc={busy ? "Chwileczkę..." : DESC[state]}
        onClick={() => void tap()}
      />
      <Modal isOpen={help} onClose={() => setHelp(false)} title="Powiadomienia" maxWidth="sm">
        <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          {state === "install"
            ? "Na iPhonie powiadomienia działają z aplikacji na ekranie początkowym. W Safari dotknij „Udostępnij”, potem „Do ekranu początkowego”, otwórz GymGate z nowej ikony i wróć do Ustawień."
            : "Powiadomienia z GymGate są zablokowane. Zezwól na nie w ustawieniach przeglądarki lub telefonu i wróć tutaj."}
        </p>
        <Button fullWidth className="mt-5" onClick={() => setHelp(false)}>OK</Button>
      </Modal>
    </>
  );
}
