import { useState } from "react";
import { Button } from "@/components/ui";
import { NoticeBody } from "./NoticeBody";
import { noticeText } from "./noticeText";
import type { useCoachNotices } from "./useCoachNotices";

/** "Trener zmienił Twój plan" on Start: small, and what changed opens on demand. */
export function PlanChangedCard({ notices, onAccept }: ReturnType<typeof useCoachNotices>) {
  const [isOpen, setIsOpen] = useState(false);
  if (notices.length === 0) return null;
  return (
    <section data-testid="coach-change" className="gg-card gg-look-card p-4 mb-6">
      <h2 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>
        Trener zmienił Twój plan
      </h2>
      <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
        {notices[0]!.coachName}
      </p>
      {isOpen && (
        <div className="mt-4 flex flex-col gap-5">
          {notices.map((n) => (
            <NoticeBody key={n.id} text={noticeText(n)} />
          ))}
        </div>
      )}
      <div className="mt-3 flex gap-2.5">
        <Button variant="secondary" size="sm" className="hit-44 flex-1" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? "Zwiń" : "Zobacz zmiany"}
        </Button>
        <Button size="sm" className="hit-44 flex-1" onClick={onAccept}>
          Akceptuj
        </Button>
      </div>
    </section>
  );
}
