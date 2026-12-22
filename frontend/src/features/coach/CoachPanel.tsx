import { useState } from "react";
import { useData } from "@/contexts/data";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useViewScroll } from "@/hooks/useViewScroll";
import type { CoachClient } from "./coachApi";
import { ClientScreen } from "./ClientScreen";
import { ClientsScreen } from "./ClientsScreen";

/** "Podopieczni" (ADR 074): the people, one person's plans, and the editor. PWA only, online only. */
export function CoachPanel({ requestLeave }: { requestLeave: (action: () => void) => void }) {
  const { isOnline } = useData();
  const [client, setClient] = useState<CoachClient | null>(null);
  const closeClient = () => setClient(null);
  useBackLayer(client !== null, closeClient, "screen");
  useViewScroll(client ? `client-${client.linkId}` : "clients", client ? 1 : 0);
  return client ? (
    <ClientScreen client={client} requestLeave={requestLeave} onBack={closeClient} />
  ) : (
    <ClientsScreen isOnline={isOnline} onOpen={setClient} />
  );
}
