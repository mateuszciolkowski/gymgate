import { ThemedIcon } from "./ThemedIcon";

/** The muted arrow at the end of a row that opens something. */
export function RowChevron() {
  return (
    <ThemedIcon id="chevronRight" size={14} className="gg-row-chevron shrink-0" style={{ color: "var(--gg-text-muted)" }}>
      <svg className="gg-icon gg-row-chevron shrink-0" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)" }} aria-hidden="true">
        <polyline points="9 6 15 12 9 18"/>
      </svg>
    </ThemedIcon>
  );
}
