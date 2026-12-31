import { useState, type ReactNode } from "react";
import { BODY } from "@/components/muscles/bodyPaths";
import { Button, FilterChip, Modal } from "@/components/ui";
import { isDrawnPicked, DRAWN_MUSCLES, narrowMuscle, toggleDrawn } from "@/utils/muscleLoad";
import { BODY_PARTS, muscleLabel, MUSCLES, musclesOfPart } from "@/utils/muscles";
import { loadBodyGender } from "@/utils/progressionStore";
import { partState, togglePart } from "../musclePick";

interface ExerciseFilterModalProps {
  isOpen: boolean;
  onClose: () => void;
  picked: string[];
  onChange: (picked: string[]) => void;
  /** Filters other than muscles. */
  toggles: { label: string; on: boolean; onToggle: () => void }[];
  canClear: boolean;
  onClear: () => void;
  /** "Pokaż 24 ćwiczenia". */
  doneLabel: string;
}

/**
 * All filters of the exercise list in one window (ADR 170). The body and the tiles show and change the same choice: a tap on a
 * tile picks the whole part at once, and its muscles appear below only to narrow it.
 */
export function ExerciseFilterModal({ isOpen, onClose, picked, onChange, toggles, canClear, onClear, doneLabel }: ExerciseFilterModalProps) {
  const [open, setOpen] = useState<string | null>(null);
  const part = BODY_PARTS.find((p) => p.value === open);
  const muscles = part ? musclesOfPart(part.value) : [];
  const state = part ? partState(picked, part.value) : "none";
  const body = BODY[loadBodyGender()];
  const close = () => {
    setOpen(null);
    onClose();
  };
  return (
    <Modal isOpen={isOpen} onClose={close} title="Filtruj ćwiczenia">
      <div className="flex flex-col gap-5 overflow-y-auto -mx-1 px-1 pb-1" style={{ maxHeight: "calc(100dvh - 220px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))" }}>
        <div className="flex flex-col gap-4">
          {/* The tiles below do the same with a keyboard or a screen reader. */}
          <div className="flex justify-center gap-8" aria-hidden="true" data-testid="filter-body">
            {(["front", "back"] as const).map((side) => (
              <svg key={side} viewBox={body[side].viewBox} height={164} width={82}>
                <path d={body[side].outline} fill="none" stroke="var(--gg-border-med)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                {body[side].parts.map((p) => {
                  const own = DRAWN_MUSCLES[p.slug];
                  return (
                    <path
                      key={p.slug}
                      data-part={p.slug}
                      d={p.d}
                      fill={isDrawnPicked(picked, p.slug) ? "var(--gg-a1)" : "var(--gg-surface3)"}
                      className={own && "cursor-pointer"}
                      style={{ transition: "fill 160ms ease-out" }}
                      onClick={own && (() => {
                        setOpen(MUSCLES.find((m) => m.value === own[0])!.part);
                        onChange(toggleDrawn(picked, p.slug));
                      })}
                    />
                  );
                })}
              </svg>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Partia">
            {BODY_PARTS.map((p) => {
              const count = musclesOfPart(p.value).filter((m) => picked.includes(m)).length;
              const some = partState(picked, p.value) === "some";
              return (
                <Tile
                  key={p.value}
                  on={count > 0}
                  onClick={() => {
                    setOpen(p.value);
                    onChange(togglePart(picked, p.value));
                  }}
                >
                  {p.label}
                  {some && <span className="num-tabular">{` · ${count}`}</span>}
                </Tile>
              );
            })}
          </div>
          {part && state !== "none" && muscles.length > 1 && (
            <div role="group" aria-label={`Tylko wybrane: ${part.label}`}>
              <h4 className="m-0 mb-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>{part.label}, tylko wybrane mięśnie</h4>
              <div className="flex flex-wrap gap-2">
                {muscles.map((m) => (
                  <FilterChip key={m} label={muscleLabel(m)} isActive={state === "some" && picked.includes(m)} onClick={() => onChange(narrowMuscle(picked, muscles, m))} />
                ))}
              </div>
            </div>
          )}
        </div>
        {toggles.length > 0 && (
          <div role="group" aria-label="Pokaż tylko">
            <h4 className="m-0 mb-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>Pokaż tylko</h4>
            <div className="flex gap-2">
              {toggles.map((t) => (
                <Tile key={t.label} on={t.on} onClick={t.onToggle}>{t.label}</Tile>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="flex gap-2.5 mt-4">
        <Button variant="secondary" size="lg" style={{ paddingInline: 16 }} disabled={!canClear} onClick={onClear}>Wyczyść</Button>
        <Button size="lg" fullWidth className="min-w-0" style={{ paddingInline: 10 }} onClick={close}>{doneLabel}</Button>
      </div>
    </Modal>
  );
}

function Tile({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="gg-chip flex-1 min-w-0 min-h-11 px-0 rounded-xl text-[13px] font-semibold cursor-pointer transition-colors"
      style={{ background: on ? "var(--gg-record-bg)" : "var(--gg-surface2)", color: on ? "var(--gg-a2)" : "var(--gg-text)", border: `1px solid ${on ? "var(--gg-a1)" : "var(--gg-border)"}` }}
    >
      {children}
    </button>
  );
}
