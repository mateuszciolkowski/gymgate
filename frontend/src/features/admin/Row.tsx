/** One thing to open or do in the panel. */
export function Row({ label, desc, danger, onClick }: { label: string; desc: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="gg-card gg-look-card w-full text-left cursor-pointer" style={{ padding: "14px 16px" }}>
      <span className="block text-[15px] font-bold" style={{ color: danger ? "var(--gg-error)" : "var(--gg-text)" }}>{label}</span>
      <span className="block text-[13px] mt-0.5 break-words" style={{ color: "var(--gg-text-muted)" }}>{desc}</span>
    </button>
  );
}
