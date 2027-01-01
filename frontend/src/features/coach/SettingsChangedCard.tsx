import { useState } from "react";
import { Button } from "@/components/ui";
import { settingsLines, type SettingsNotice } from "@/utils/personSettings";

const SHOWN = 4;

/** "Trener zmienił ustawienia" on Start (ADR 174): what changed in short lines; the settings already work. */
export function SettingsChangedCard({ notices, onAccept }: { notices: SettingsNotice[]; onAccept: () => void }) {
  const [all, setAll] = useState(false);
  if (notices.length === 0) return null;
  const lines = notices.flatMap((n) => settingsLines(n.changes));
  const hidden = all ? 0 : Math.max(0, lines.length - SHOWN);
  return (
    <section data-testid="coach-settings-change" className="gg-card gg-look-card p-4 mb-6">
      <h2 className="m-0 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>
        Trener zmienił ustawienia
      </h2>
      <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>
        {notices[0]!.coachName}
      </p>
      <ul className="list-none m-0 mt-3 p-0 flex flex-col gap-1 text-[14px] leading-snug" style={{ color: "var(--gg-text)" }}>
        {lines.slice(0, lines.length - hidden).map((line, i) => (
          <li key={i} className="break-words">{line}</li>
        ))}
      </ul>
      <p className="m-0 mt-2 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
        Zmienisz to w Ustawieniach.
      </p>
      <div className="mt-3 flex gap-2.5">
        {hidden > 0 && (
          <Button variant="secondary" size="sm" className="hit-44 flex-1" onClick={() => setAll(true)}>
            Pokaż resztę ({hidden})
          </Button>
        )}
        <Button size="sm" className="hit-44 flex-1" onClick={onAccept}>
          Akceptuj
        </Button>
      </div>
    </section>
  );
}
