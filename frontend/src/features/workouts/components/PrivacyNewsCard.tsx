import { useState } from "react";
import { Button } from "@/components/ui";
import { PRIVACY_URL } from "@/constants/legal";
import { PRIVACY_NEWS, privacyNewsKey, privacyNewsShown } from "@/utils/privacyNews";
import { loadDeviceFlag, saveDeviceFlag } from "@/utils/progressionStore";

/** What changes in the privacy policy, on Start until "Rozumiem" (ADR 142). */
export function PrivacyNewsCard({ userId }: { userId: string }) {
  const key = privacyNewsKey(userId);
  const [read, setRead] = useState(() => loadDeviceFlag(key));
  if (read || !privacyNewsShown(new Date())) return null;
  return (
    <section data-testid="privacy-news" className="gg-card gg-look-card p-4 mb-6">
      <h2 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>{PRIVACY_NEWS.title}</h2>
      <p className="m-0 mt-1 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>{PRIVACY_NEWS.text}</p>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
        <Button variant="secondary" size="sm" className="hit-44" onClick={() => { saveDeviceFlag(key); setRead(true); }}>Rozumiem</Button>
        <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer" className="min-h-11 inline-flex items-center text-[13px] font-semibold" style={{ color: "var(--gg-a2)" }}>Polityka prywatności</a>
      </div>
    </section>
  );
}
