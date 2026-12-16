import type { ReactNode } from "react";
import { ThemedIcon } from "@/components/icons/ThemedIcon";

export interface SettingsRowProps {
  icon: ReactNode;
  label: string;
  desc: string;
  onClick: () => void;
}

/** One tappable row of the settings lists: icon, label, one-line description, chevron. */
export function SettingsRow({ icon, label, desc, onClick }: SettingsRowProps) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-3.5 w-full text-left rounded-2xl transition-all duration-150 active:scale-[0.99] border-none cursor-pointer"
      style={{
        padding: "14px 16px",
        background: "var(--gg-surface)",
        border: "1px solid var(--gg-border)",
        boxShadow: "var(--gg-shadow)",
      }}
    >
      <div
        className="flex items-center justify-center flex-shrink-0 rounded-xl"
        style={{ width: 38, height: 38, background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}
      >
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-bold truncate" style={{ color: "var(--gg-text)" }}>
          {label}
        </div>
        <div className="text-label mt-0.5 truncate" style={{ color: "var(--gg-text-muted)" }}>
          {desc}
        </div>
      </div>
      <ThemedIcon id="chevronRight" size={15} style={{ color: "var(--gg-text-muted)" }}>
        <svg className="gg-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="var(--gg-text-muted)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 18l6-6-6-6"/>
        </svg>
      </ThemedIcon>
    </button>
  );
}
