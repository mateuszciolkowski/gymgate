import { gymLabel } from "@/utils/gymResults";
import type { ReadyMachine } from "@/utils/myMachines";
import { MachineThumb } from "./MachineThumb";
import type { useReadyMachines } from "./useReadyMachines";

/** One group of ready machines, each taken with one tap; `gymId`: the gym that needs no name next to its machines. */
export function ReadyList({ title, machines, names, gymId, disabled, onPick }: { title?: string; machines: ReadyMachine[]; names: Record<string, string>; gymId: string; disabled?: boolean; onPick: (machine: ReadyMachine) => void }) {
  if (machines.length === 0) return null;
  return (
    <section>
      {title && <h3 className="m-0 mt-2 mb-1.5 text-[13px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>{title}</h3>}
      <ul className="m-0 p-0 list-none flex flex-col gap-2">
        {machines.map((m) => (
          <li key={m.id}>
            <button
              type="button"
              disabled={disabled}
              data-testid={`ready-${m.id}`}
              onClick={() => onPick(m)}
              className="w-full min-h-12 px-3 py-2 flex items-center gap-2.5 rounded-xl text-left cursor-pointer"
              style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)", color: "var(--gg-text)" }}
            >
              <MachineThumb thumb={m.thumb} size={48} />
              <span className="flex-1 min-w-0">
                <span className="block text-[14px] font-semibold break-words">{m.name}</span>
                {(m.brand || m.gymId !== gymId) && <span className="block text-[13px] break-words" style={{ color: "var(--gg-text-sub)" }}>{[m.brand, m.gymId !== gymId && gymLabel(m.gymId, names)].filter(Boolean).join(" · ")}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Ready machines to take with one tap: those of this gym, then those of the chain, which only may be here. */
export function ReadyMachines({ here, chain, ...list }: ReturnType<typeof useReadyMachines> & { gymId: string; disabled?: boolean; onPick: (machine: ReadyMachine) => void }) {
  return (
    <>
      <ReadyList machines={here} {...list} />
      <ReadyList title="Mogą być też tutaj" machines={chain} {...list} />
    </>
  );
}
