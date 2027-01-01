import { useCallback, useEffect, useRef, useState } from "react";
import { withChange, type PersonSettings, type SettingsChange } from "@/domain/personSettings";
import { showToast } from "@/ui";
import { useCoachApi } from "./coachApi";
import { message } from "./parts";

/** A trainee's training settings (ADR 174, PWA usePersonSettings): a change shows at once and goes out at once, one after the other. */
export function usePersonSettings(clientId: string) {
  const api = useCoachApi();
  const [settings, setSettings] = useState<PersonSettings | null>(null);
  const [error, setError] = useState("");
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const waiting = useRef(0);

  const load = useCallback(
    () =>
      api.settings(clientId).then(
        (fresh) => {
          setSettings(fresh);
          setError("");
        },
        (e) => setError(message(e)),
      ),
    [api, clientId],
  );
  useEffect(() => void load(), [load]);

  const change = (part: SettingsChange) => {
    setSettings((now) => now && withChange(now, part));
    waiting.current++;
    queue.current = queue.current.then(async () => {
      try {
        const fresh = await api.saveSettings(clientId, part);
        // An answer from before a later tap must not turn that tap back.
        if (--waiting.current === 0) setSettings(fresh);
      } catch (e) {
        waiting.current--;
        showToast(`Nie zapisano. ${message(e)}`);
        await load(); // what the person really has
      }
    });
  };
  return { settings, error, change, retry: () => { setError(""); void load(); } };
}
