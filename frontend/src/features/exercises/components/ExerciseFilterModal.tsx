import { useState, type ReactNode } from "react";
import { BODY } from "@/components/muscles/bodyPaths";
import { ActionList, ActionRow, Button, Modal } from "@/components/ui";
import { isDrawnPicked, DRAWN_MUSCLES, narrowMuscle, toggleDrawn } from "@/utils/muscleLoad";
import { BODY_PARTS, muscleLabel, musclesOfPart } from "@/utils/muscles";
import { loadBodyGender } from "@/utils/progressionStore";
import { partFilters, partState, togglePart } from "../musclePick";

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
 * tile picks the whole part. "Dokładne mięśnie" is a second step with every picked part, to narrow any of them.
 */
export function ExerciseFilterModal({ isOpen, onClose, picked, onChange, toggles, canClear, onClear, doneLabel }: ExerciseFilterModalProps) {
  const [detail, setDetail] = useState(false);
  // Only parts with something to choose from.
  const parts = BODY_PARTS.filter((p) => partState(picked, p.value) !== "none" && musclesOfPart(p.value).length > 1);
  const narrowed = parts.filter((p) => partState(picked, p.value) === "some").map((p) => p.value as string);
  const narrowing = detail && parts.length > 0;
  const body = BODY[loadBodyGender()];
  const close = () => {
    setDetail(false);
    onClose();
  };
  return (
    <Modal isOpen={isOpen} onClose={close} title={narrowing ? "Dokładne mięśnie" : "Filtruj ćwiczenia"} onBack={narrowing ? () => setDetail(false) : undefined}>
      <div className="flex flex-col gap-5 overflow-y-auto -mx-1 px-1 pb-1" style={{ maxHeight: "calc(100dvh - 220px - env(safe-area-inset-top, 0px) - env(safe-area-inset-bottom, 0px))" }}>
        <div className="flex flex-col gap-4">
          {/* The tiles below do the same with a keyboard or a screen reader. */}
          <div className="flex justify-center gap-8" aria-hidden="true" data-testid="filter-body">
            {(["front", "back"] as const).map((side) => (
              <svg key={side} viewBox={body[side].viewBox} height={150} width={75}>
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
                      onClick={own && (() => onChange(toggleDrawn(picked, p.slug)))}
                    />
                  );
                })}
              </svg>
            ))}
          </div>
          {narrowing ? parts.map((p) => {
            const muscles = musclesOfPart(p.value);
            const whole = !narrowed.includes(p.value);
            return (
              <div key={p.value} role="group" aria-label={p.label}>
                <h4 className="m-0 mb-2 text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>{p.label}</h4>
                <div className="grid grid-cols-2 gap-2 [&>button]:px-2">
                  <Tile on={whole} onClick={() => onChange([...picked.filter((m) => !muscles.includes(m)), ...muscles])}>Wszystkie</Tile>
                  {muscles.map((m) => (
                    <Tile key={m} on={!whole && picked.includes(m)} onClick={() => onChange(narrowMuscle(picked, muscles, m))}>{muscleLabel(m)}</Tile>
                  ))}
                </div>
              </div>
            );
          }) : (
            <>
              <div className="grid grid-cols-3 gap-2" role="group" aria-label="Partia">
                {BODY_PARTS.map((p) => (
                  <Tile key={p.value} on={partState(picked, p.value) !== "none"} onClick={() => onChange(partState(picked, p.value) === "none" ? togglePart(picked, p.value) : picked.filter((m) => !musclesOfPart(p.value).includes(m)))}>
                    {p.label}
                  </Tile>
                ))}
              </div>
              {/* Always there, so the tiles do not move under the finger. */}
              <ActionList>
                <ActionRow
                  label="Dokładne mięśnie"
                  desc={<span className="block truncate">{parts.length === 0 ? "Najpierw wybierz partię" : narrowed.length === 0 ? "Wszystkie w wybranych partiach" : partFilters(picked).filter((f) => narrowed.includes(f.part)).map((f) => f.label).join(", ")}</span>}
                  disabled={parts.length === 0}
                  testId="filter-muscles"
                  onClick={() => setDetail(true)}
                />
              </ActionList>
            </>
          )}
        </div>
        {!narrowing && toggles.length > 0 && (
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
        {!narrowing && <Button variant="secondary" size="lg" style={{ paddingInline: 16 }} disabled={!canClear} onClick={onClear}>Wyczyść</Button>}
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
      className="gg-chip flex-1 min-w-0 min-h-11 px-0 rounded-xl text-[13px] leading-tight font-semibold cursor-pointer transition-colors"
      style={{ background: on ? "var(--gg-record-bg)" : "var(--gg-surface2)", color: on ? "var(--gg-a2)" : "var(--gg-text)", border: `1px solid ${on ? "var(--gg-a1)" : "var(--gg-border)"}` }}
    >
      {children}
    </button>
  );
}
