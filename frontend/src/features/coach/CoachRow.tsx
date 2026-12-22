import { useCallback, useEffect, useState } from "react";
import { ConfirmModal } from "@/components/ui";
import { SettingsRow } from "@/features/menu/components/SettingsRow";
import { showToast } from "@/utils/toast";
import { CoachInviteDialog } from "./CoachInviteDialog";
import { coachApi, type CoachMe } from "./coachApi";

const OFFLINE = "Trener wymaga połączenia z internetem.";

/** Ustawienia → "Trener": the trainee's coach, or the place to type a coach's code (ADR 074). */
export function CoachRow({ isOnline }: { isOnline: boolean }) {
  /** undefined = not known yet. */
  const [coach, setCoach] = useState<CoachMe["coach"] | undefined>(undefined);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    coachApi.me().then((me) => setCoach(me.coach), () => undefined);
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

  return (
    <>
      <SettingsRow
        icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 11l2 2 4-4"/></svg>}
        label="Trener"
        desc={coach ? coach.name : isOnline ? "Mam kod od trenera" : "Wymaga połączenia z internetem"}
        onClick={() => {
          if (!isOnline) return showToast(OFFLINE);
          // Not known yet (a failed or running request): ask again instead of offering a code to someone who has a coach.
          if (coach === undefined) return load();
          setOpen(true);
        }}
      />
      {open && !coach && <CoachInviteDialog onClose={() => setOpen(false)} onAccepted={load} />}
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
