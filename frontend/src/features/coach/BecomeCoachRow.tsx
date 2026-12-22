import { SettingsRow } from "@/features/menu/components/SettingsRow";
import { useIsCoach } from "./coachApi";

/** Ustawienia → "Zostań trenerem": the way in before the menu shows "Podopieczni" (ADR 074). */
export function BecomeCoachRow({ onOpen }: { onOpen: () => void }) {
  const isCoach = useIsCoach();
  return (
    <SettingsRow
      icon={<svg className="gg-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><path d="M16 4.6a3.5 3.5 0 010 6.8M18 14.5c2.1.8 3.5 2.8 3.5 5.5"/></svg>}
      label={isCoach ? "Podopieczni" : "Zostań trenerem"}
      desc="Układaj plany innym osobom"
      onClick={onOpen}
    />
  );
}
