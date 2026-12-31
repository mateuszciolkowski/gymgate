import type { ReactNode } from "react";
import type { TourStepId } from "@/utils/tour";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

export interface SettingsRowProps {
  icon: ReactNode;
  label: string;
  desc: string;
  onClick: () => void;
  /** Marks the row for the guide. */
  tour?: TourStepId;
  /** Something that cannot be undone, in red. */
  danger?: boolean;
}

/** One tappable row of the settings lists: icon, label, one-line description, chevron. */
export function SettingsRow({ icon, label, desc, onClick, tour, danger }: SettingsRowProps) {
  return (
    <button
      onClick={onClick}
      data-tour={tour}
      className="gg-list-row gg-look-panel gg-look-shadow flex items-center gap-3.5 w-full text-left rounded-2xl transition-all duration-150 active:scale-[0.99] border-none cursor-pointer"
      style={{ padding: "14px 16px" }}
    >
      <div
        className="gg-row-marker gg-look-fill flex items-center justify-center flex-shrink-0 rounded-xl"
        style={{ width: 38, height: 38, color: danger ? "var(--gg-error)" : "var(--gg-text-sub)" }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-bold leading-snug" style={{ color: danger ? "var(--gg-error)" : "var(--gg-text)" }}>
          {label}
        </div>
        <div className="text-label mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
          {desc}
        </div>
      </div>
      <ThemedIcon id="chevronRight" size={15} className="gg-row-chevron" style={{ color: "var(--gg-text-muted)" }}>
        <svg className="gg-icon gg-row-chevron" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18l6-6-6-6"/>
        </svg>
      </ThemedIcon>
    </button>
  );
}

/** Settings rows and switches that belong together, as one card (ADR 139, same as the app's SettingsSection). */
export function SettingsSection({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      {title && (
        <h2 className="text-[13px] font-bold m-0 mt-2 px-1" style={{ color: "var(--gg-text-muted)" }}>
          {title}
        </h2>
      )}
      <div className="gg-card gg-look-card gg-rows">{children}</div>
    </section>
  );
}
