import { useState } from "react";
import { ConfirmModal } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";

export const unsyncedLogoutText = (pending: number) =>
  `Masz niezsynchronizowane zmiany (${pending}). Wylogowanie usunie je bezpowrotnie z tego urządzenia. Wylogować mimo to?`;

/** Logout that asks about unsynced changes in the app's ConfirmModal instead of `window.confirm` (#208). Render `dialog`. */
export function useLogout() {
  const { logout } = useAuth();
  const [ask, setAsk] = useState<{ pending: number; answer: (ok: boolean) => void } | null>(null);
  const reply = (ok: boolean) => {
    ask?.answer(ok);
    setAsk(null);
  };
  const confirmUnsynced = (pending: number) => new Promise<boolean>((answer) => setAsk({ pending, answer }));
  const dialog = (
    <ConfirmModal
      title="Niezsynchronizowane zmiany"
      message={ask ? unsyncedLogoutText(ask.pending) : null}
      confirmLabel="Wyloguj"
      onConfirm={() => reply(true)}
      onClose={() => reply(false)}
    />
  );
  return { logout: () => logout({ confirmUnsynced }), dialog };
}
