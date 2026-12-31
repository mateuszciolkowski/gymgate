import type { ReactNode } from "react";
import type { MyMachine } from "@/utils/myMachines";
import { MachineThumb } from "./MachineThumb";

/** One machine in a list: photo, name, a line under it, and what is still missing. */
export function MachineRow({ machine, title = machine.name, children, onClick }: { machine: MyMachine; title?: string; children: ReactNode; onClick: () => void }) {
  return (
    <li className="border-t first:border-t-0" style={{ borderColor: "var(--gg-border)" }}>
      <button type="button" data-testid={`machine-${machine.key}`} onClick={onClick} className="w-full min-h-[72px] py-2.5 flex items-center gap-3 text-left bg-transparent border-none p-0 cursor-pointer">
        <MachineThumb thumb={machine.thumb} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-5 font-bold break-words" style={{ color: "var(--gg-text)" }}>{title}</span>
          <span className="block text-[13px] leading-[18px] num-tabular" style={{ color: "var(--gg-text-sub)" }}>{children}</span>
          {!machine.named && <span className="block text-[13px] leading-[18px] font-semibold" style={{ color: "var(--gg-a2)" }}>Nazwij i dodaj zdjęcie</span>}
        </span>
        <svg className="gg-icon shrink-0" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-text-muted)" }} aria-hidden="true">
          <polyline points="9 6 15 12 9 18" />
        </svg>
      </button>
    </li>
  );
}
