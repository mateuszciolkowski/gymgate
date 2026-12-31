import { gymLabel } from "@/utils/gymResults";
import type { ReadyMachine } from "@/utils/myMachines";
import { MachineThumb } from "./MachineThumb";
import type { useReadyMachines } from "./useReadyMachines";

/** Ready machines to take with one tap: those of this gym, then those of the chain, which only may be here. */
export function ReadyMachines({ here, chain, names, disabled, onPick }: ReturnType<typeof useReadyMachines> & { disabled?: boolean; onPick: (machine: ReadyMachine) => void }) {
  const list = (title: string, machines: ReadyMachine[], withGym: boolean) =>
    machines.length > 0 && (
      <section>
        <h3 className="m-0 mt-2 mb-1.5 text-[13px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>{title}</h3>
        <ul className="m-0 p-0 list-none flex flex-col gap-2">
          {machines.map((m) => (
            <li key={m.id}>
              <button
                type="button"
                disabled={disabled}
                data-testid={`ready-${m.id}`}
                onClick={() => onPick(m)}
                className="w-full min-h-12 px-3 py-2 flex items-center gap-2.5 rounded-xl text-left bg-transparent cursor-pointer"
                style={{ border: "1px solid var(--gg-border-med)", color: "var(--gg-text)" }}
              >
                <MachineThumb thumb={m.thumb} size={48} />
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] font-semibold break-words">{m.name}</span>
                  {(m.brand || withGym) && <span className="block text-[13px] break-words" style={{ color: "var(--gg-text-sub)" }}>{[m.brand, withGym && gymLabel(m.gymId, names)].filter(Boolean).join(" · ")}</span>}
                </span>
                <span className="shrink-0 text-[13px] font-bold" style={{ color: "var(--gg-a2)" }}>Wybierz</span>
              </button>
            </li>
          ))}
        </ul>
      </section>
    );
  return (
    <>
      {list("Gotowe na tej siłowni", here, false)}
      {list("W innym klubie tej sieci, może być też tu", chain, true)}
    </>
  );
}
