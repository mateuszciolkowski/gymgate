import { photoSrc } from "@/utils/gymPhoto";

/** The small photo of a machine, or a camera where there is none yet. */
export function MachineThumb({ thumb, size = 56 }: { thumb: string | null; size?: number }) {
  const box = { width: size, height: size, borderRadius: size < 40 ? 6 : 12 };
  if (thumb) return <img src={photoSrc(thumb)} alt="" className="shrink-0 object-cover" style={box} />;
  return (
    <span aria-hidden="true" className="shrink-0 flex items-center justify-center" style={{ ...box, background: "var(--gg-surface2)", color: "var(--gg-text-muted)" }}>
      <svg className="gg-icon" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
        <path d="M4 8h3l2-3h6l2 3h3v11H4zM12 10a3.5 3.5 0 100 7 3.5 3.5 0 000-7z" />
      </svg>
    </span>
  );
}
