import { useCallback, useEffect, useState } from "react";
import type { CoachMe } from "@/domain/coachNotice";
import { authErrorMessage, SERVER_TEXT } from "@/features/auth/messages";
import { Row } from "@/features/settings/SettingsRow";
import { useSession, useSync } from "@/providers";
import { useTheme } from "@/theme";
import { ConfirmModal, Icon, showToast } from "@/ui";
import { CoachInviteModal } from "./CoachInviteModal";

const OFFLINE = "Trener wymaga połączenia z internetem.";

/** Ustawienia → "Trener" (PWA CoachRow): the trainee's coach, or the place to type a coach's code (ADR 074). */
export function CoachRow() {
  const { theme } = useTheme();
  const { api } = useSession().session;
  const { offline } = useSync();
  /** undefined = not known yet. */
  const [coach, setCoach] = useState<CoachMe["coach"] | undefined>(undefined);
  const [open, setOpen] = useState(false);

  const load = useCallback(() => {
    api.get("/api/coach/me").then(
      (res) => setCoach((res as { data: CoachMe }).data.coach),
      () => undefined,
    );
  }, [api]);
  useEffect(() => {
    if (!offline) load();
  }, [offline, load]);

  const press = () => {
    if (offline) return showToast(OFFLINE);
    // Not known yet (a failed or running request): ask again instead of offering a code to someone who has a coach.
    if (coach === undefined) return load();
    setOpen(true);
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

  return (
    <>
      <Row
        testID="settings-coach"
        icon={<Icon name="user" color={theme.colors.textSub} />}
        label="Trener"
        desc={coach ? coach.name : offline ? "Wymaga połączenia z internetem" : "Mam kod od trenera"}
        onPress={press}
      />
      {open && !coach ? <CoachInviteModal onClose={() => setOpen(false)} onAccepted={load} /> : null}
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
