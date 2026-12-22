import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState, Modal, ScreenHeader } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { keepDraftsOf } from "@/utils/coachDrafts";
import { plural } from "@/utils/plural";
import { showToast } from "@/utils/toast";
import { coachApi, type CoachClient } from "./coachApi";
import { message, shortDate } from "./coachText";

const DAY = 24 * 60 * 60 * 1000;
const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

function lastWorkout(iso: string | null): string {
  if (!iso) return "Jeszcze bez treningu";
  const days = Math.round((midnight(new Date()) - midnight(new Date(iso))) / DAY);
  return `Ostatni trening: ${days <= 0 ? "dziś" : days === 1 ? "wczoraj" : `${days} dni temu`}`;
}

function thisWeek(dates: string[]): string {
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - ((now.getDay() + 6) % 7)).getTime();
  const n = dates.filter((d) => new Date(d).getTime() >= monday).length;
  return `${n} ${plural(n, "trening", "treningi", "treningów")} w tym tygodniu`;
}

/** "Podopieczni": who the coach works with, and the invitations nobody has used yet. */
export function ClientsScreen({ isOnline, onOpen }: { isOnline: boolean; onOpen: (client: CoachClient) => void }) {
  const coachId = useAuth().user?.id;
  const [list, setList] = useState<Awaited<ReturnType<typeof coachApi.clients>> | null>(null);
  const [error, setError] = useState("");
  const [invite, setInvite] = useState<{ code: string; expiresAt: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      coachApi.clients().then(
        (l) => {
          setList(l);
          if (coachId) keepDraftsOf(coachId, l.clients.map((person) => person.userId));
          setError("");
        },
        (e) => setError(message(e)),
      ),
    [coachId],
  );
  useEffect(() => {
    if (isOnline) void load();
  }, [isOnline, load]);

  const add = async () => {
    setBusy(true);
    try {
      setInvite(await coachApi.createInvite());
      void load();
      void coachApi.me().catch(() => undefined); // "Podopieczni" appears in the menu
    } catch (e) {
      showToast(message(e));
    }
    setBusy(false);
  };
  const cancel = (id: string) => coachApi.endLink(id).then(load, (e) => showToast(message(e)));
  const link = invite && `${window.location.origin}/#trener=${invite.code}`;
  const send = async () => {
    const text = `Zostań moim podopiecznym w GymGate: ${link}\nKod do wpisania w aplikacji: ${invite!.code}`;
    try {
      if (navigator.share) return await navigator.share({ text });
      await navigator.clipboard.writeText(text);
      showToast("Skopiowano link");
    } catch (e) {
      if ((e as Error).name !== "AbortError") showToast("Nie udało się skopiować. Przepisz kod.");
    }
  };

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title="Podopieczni" />
      {!isOnline && !list ? (
        <EmptyState title="Podopieczni wymagają połączenia z internetem." />
      ) : error && !list ? (
        <div role="alert">
          <EmptyState title={error} />
          <Button variant="secondary" fullWidth onClick={() => void load()}>Spróbuj ponownie</Button>
        </div>
      ) : !list ? (
        <p className="text-[14px]" style={{ color: "var(--gg-text-muted)" }}>Ładowanie...</p>
      ) : (
        <>
          {list.clients.length === 0 && (
            <EmptyState title="Nie masz jeszcze podopiecznych" description="Wyślij komuś kod. Gdy się zgodzi, ułożysz tej osobie plan, a ona zobaczy zmiany u siebie." />
          )}
          <div className="flex flex-col gap-3">
            {list.clients.map((c) => (
              <button key={c.linkId} type="button" onClick={() => onOpen(c)} className="gg-card gg-look-plan w-full text-left cursor-pointer" style={{ padding: "14px 16px" }}>
                <span className="block font-barlow font-bold text-[17px]" style={{ color: "var(--gg-text)" }}>{c.firstName} {c.lastName}</span>
                <span className="block text-[13px] mt-1" style={{ color: "var(--gg-text-sub)" }}>{lastWorkout(c.lastWorkoutAt)} · {thisWeek(c.recentWorkouts)}</span>
                <span className="block text-[13px] mt-0.5" style={{ color: "var(--gg-text-muted)" }}>{c.activePlanName ? `Aktywny plan: ${c.activePlanName}` : "Bez aktywnego planu"}</span>
              </button>
            ))}
          </div>
          {list.invites.map((i) => (
            <div key={i.id} className="flex items-center gap-3 mt-3">
              <span className="flex-1 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Zaproszenie czeka, ważne do {shortDate(i.expiresAt)}</span>
              <Button variant="ghost" size="sm" aria-label="Anuluj zaproszenie" onClick={() => void cancel(i.id)}>Anuluj</Button>
            </div>
          ))}
          <Button fullWidth size="lg" className="mt-5" loading={busy} disabled={!isOnline} onClick={() => void add()}>Dodaj podopiecznego</Button>
        </>
      )}

      {invite && (
        <Modal isOpen onClose={() => setInvite(null)} title="Wyślij zaproszenie" maxWidth="sm">
          <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
            Kod jest dla jednej osoby i działa do {shortDate(invite.expiresAt)}. W aplikacji wpisuje się go w Ustawieniach, w wierszu „Trener”.
          </p>
          <p className="my-4 text-center font-barlow font-black text-[30px] tracking-widest select-all" style={{ color: "var(--gg-text)" }}>{invite.code}</p>
          <p className="m-0 text-[12px] break-all select-all" style={{ color: "var(--gg-text-muted)" }}>{link}</p>
          <Button fullWidth className="mt-5" onClick={() => void send()}>Wyślij link</Button>
        </Modal>
      )}
    </div>
  );
}
