import { useCallback, useEffect, useState } from "react";
import type { CoachMe } from "@/domain/coachNotice";
import { authErrorMessage, SERVER_TEXT } from "@/features/auth/messages";
import { Row } from "@/features/settings/SettingsRow";
import { useSession, useSync } from "@/providers";
import { useTheme } from "@/theme";
import { ConfirmModal, Icon, showToast, Switch } from "@/ui";
import { CoachInviteModal } from "./CoachInviteModal";

const OFFLINE = "Trener wymaga połączenia z internetem.";

const UNKNOWN = "Osoba, która układa Ci plany";

/** Ustawienia → "Trener" (PWA CoachRow): the trainee's coach, or the place to type a coach's code (ADR 074). */
export function CoachRow() {
  const { theme } = useTheme();
  const { api } = useSession().session;
  const { offline, state } = useSync();
  /** undefined = not known yet. */
  const [coach, setCoach] = useState<CoachMe["coach"] | undefined>(undefined);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => api.get("/api/coach/me").then((res) => setCoach((res as { data: CoachMe }).data.coach)), [api]);
  // Settings stays mounted, so the row is read again after each sync: the coach may have changed elsewhere.
  useEffect(() => {
    if (!offline) load().catch(() => undefined);
  }, [offline, load, state.lastSuccessAt]);

  const press = () => {
    if (offline) return showToast(OFFLINE);
    // Asked again first: nobody with a coach is offered a code, and nobody ends what is already over.
    load().then(() => setOpen(true), (e) => showToast(authErrorMessage(e, SERVER_TEXT)));
  };
  const end = async () => {
    setOpen(false);
    if (!coach) return;
    try {
      await api.delete(`/api/coach/links/${coach.linkId}`);
      setCoach(null);
      showToast("Współpraca zakończona. Plany zostają u Ciebie.");
    } catch (e) {
      showToast(authErrorMessage(e, SERVER_TEXT));
    }
  };

  const share = async (weightAndGym: boolean) => {
    if (!coach) return;
    if (offline) return showToast(OFFLINE);
    setCoach({ ...coach, weightAndGym });
    try {
      await api.patch(`/api/coach/links/${coach.linkId}`, { weightAndGym });
    } catch (e) {
      setCoach(coach);
      showToast(authErrorMessage(e, SERVER_TEXT));
    }
  };

  return (
    <>
      <Row
        testID="settings-coach"
        icon={<Icon name="user" color={theme.colors.textSub} />}
        label="Trener"
        desc={coach?.name ?? (offline ? "Wymaga połączenia z internetem" : coach === null ? "Mam kod od trenera" : UNKNOWN)}
        onPress={press}
      />
      {coach?.weightAndGym !== undefined ? (
        <Switch testID="coach-weight-and-gym" checked={coach.weightAndGym} onChange={(on) => void share(on)} label="Trener widzi wagę i siłownię" description="Może je też zmieniać" />
      ) : null}
      {open && coach === null ? <CoachInviteModal onClose={() => setOpen(false)} onAccepted={() => void load().catch(() => undefined)} /> : null}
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
