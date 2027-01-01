import { useCallback, useEffect, useState } from "react";
import { ConfirmModal, Switch } from "@/components/ui";
import { SettingsRow } from "@/features/menu/components/SettingsRow";
import { showToast } from "@/utils/toast";
import { CoachInviteDialog } from "./CoachInviteDialog";
import { coachApi, type CoachMe } from "./coachApi";

const OFFLINE = "Trener wymaga połączenia z internetem.";

const UNKNOWN = "Osoba, która układa Ci plany";

/** Ustawienia → "Trener": the trainee's coach, or the place to type a coach's code (ADR 074). */
export function CoachRow({ isOnline }: { isOnline: boolean }) {
  /** undefined = not known yet. */
  const [coach, setCoach] = useState<CoachMe["coach"] | undefined>(undefined);
  const [open, setOpen] = useState(false);

  const load = useCallback((onError?: (e: unknown) => void) => {
    coachApi.me().then((me) => setCoach(me.coach), onError ?? (() => undefined));
  }, []);
  useEffect(() => {
    if (isOnline) load();
  }, [isOnline, load]);

  const end = async () => {
    setOpen(false);
    if (!coach) return;
    try {
      await coachApi.endLink(coach.linkId);
      setCoach(null);
      showToast("Współpraca zakończona. Plany zostają u Ciebie.");
    } catch (e) {
      showToast(e instanceof Error ? e.message : "Nie udało się zakończyć współpracy.");
    }
  };

  const share = async (weightAndGym: boolean) => {
    if (!coach) return;
    if (!isOnline) return showToast(OFFLINE);
    setCoach({ ...coach, weightAndGym });
    try {
      await coachApi.share(coach.linkId, weightAndGym);
    } catch (e) {
      setCoach(coach);
      showToast(e instanceof Error ? e.message : "Nie udało się zapisać.");
    }
  };

  return (
    <>
      <SettingsRow
        icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 11l2 2 4-4"/></svg>}
        label="Trener"
        desc={coach?.name ?? (!isOnline ? "Wymaga połączenia z internetem" : coach === null ? "Mam kod od trenera" : UNKNOWN)}
        onClick={() => {
          if (!isOnline) return showToast(OFFLINE);
          setOpen(true);
          // Not known yet: the right dialog opens with the answer, so nobody with a coach is offered a code.
          if (coach === undefined) {
            load((e) => {
              setOpen(false);
              showToast(e instanceof Error ? e.message : "Nie udało się sprawdzić trenera.");
            });
          }
        }}
      />
      {coach?.weightAndGym !== undefined && (
        <Switch checked={coach.weightAndGym} onChange={(on) => void share(on)} label="Trener widzi wagę i siłownię" description="Może je też zmieniać" />
      )}
      {open && coach === null && <CoachInviteDialog onClose={() => setOpen(false)} onAccepted={load} />}
      <ConfirmModal
        title={coach?.name ?? ""}
        message={open && coach ? "To Twój trener. Po zakończeniu współpracy nie zobaczy już Twoich planów i treningów. Plany zostają u Ciebie." : null}
        confirmLabel="Zakończ współpracę"
        onConfirm={() => void end()}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
