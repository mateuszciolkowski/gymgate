import { Button } from "@/components/ui";
import { loadRestSeconds } from "@/utils/progressionStore";
import { acceptRestOffer, dismissRestOffer, useRestOffer } from "./restTimerStore";

/**
 * The rest timer offered once per device, after the first saved set (ADR 076). It sits above the action bar and blocks
 * nothing: the next set, an answer or leaving the workout takes it away for good.
 */
export function RestOfferBar({ workoutId }: { workoutId: string }) {
  const offer = useRestOffer();
  if (offer?.workoutId !== workoutId) return null;
  return (
    <div
      data-testid="rest-offer"
      role="status"
      className="w-full max-w-md rounded-2xl p-3 pointer-events-auto"
      style={{ background: "var(--gg-nav-bg)", border: "1px solid var(--gg-border-med)", boxShadow: "var(--gg-shadow-elevated)", backdropFilter: "blur(20px)" }}
    >
      <p className="text-[14px] font-bold m-0" style={{ color: "var(--gg-text)" }}>
        Odliczać przerwę po serii?
      </p>
      <p className="text-[12px] m-0 mt-0.5" style={{ color: "var(--gg-text-sub)" }}>
        {loadRestSeconds()} sekund, na końcu sygnał. Zmienisz to w ustawieniach treningu.
      </p>
      <div className="flex gap-2 mt-2.5">
        <Button variant="secondary" className="flex-1 min-w-0" onClick={dismissRestOffer}>
          Nie, dzięki
        </Button>
        <Button className="flex-1 min-w-0" onClick={() => acceptRestOffer()}>
          Włącz timer
        </Button>
      </div>
    </div>
  );
}
