import { useState } from "react";
import { useData } from "@/contexts/data";
import type { CoachClient } from "./coachApi";
import { ClientScreen } from "./ClientScreen";
import { ClientsScreen } from "./ClientsScreen";

/** "Podopieczni" (ADR 074): the people, one person's plans, and the editor. PWA only, online only. */
export function CoachPanel({ requestLeave }: { requestLeave: (action: () => void) => void }) {
  const { isOnline } = useData();
  const [client, setClient] = useState<CoachClient | null>(null);
  return client ? (
    <ClientScreen client={client} requestLeave={requestLeave} onBack={() => setClient(null)} />
  ) : (
    <ClientsScreen isOnline={isOnline} onOpen={setClient} />
  );
}
