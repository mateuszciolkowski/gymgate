import { useEffect, useState } from "react";
import { useData } from "@/contexts/data";
import { Modal } from "@/components/ui";
import type { WorkoutPlanVersion } from "@/types";
import { diffVersions, type PlanChange } from "../planHistory";
import { setCountLabel, versionRangeLabel, versionSummaries, workoutCountLabel } from "../planVersion";

interface PlanVersionsModalProps {
  planId: string;
  onClose: () => void;
  /** Opens a workout of the list; the dialog closes first. */
  onOpenWorkout?: ((workoutId: string) => void) | undefined;
}

const CHANGE_STYLE: Record<PlanChange["type"], { sign: string; color: string }> = {
  added: { sign: "+", color: "#22c55e" },
  removed: { sign: "−", color: "var(--gg-error)" },
  moved: { sign: "↕", color: "var(--gg-a1)" },
  name: { sign: "✎", color: "var(--gg-text-sub)" },
  shortName: { sign: "✎", color: "var(--gg-text-sub)" },
  public: { sign: "◉", color: "var(--gg-text-sub)" },
};

function describeChange(c: PlanChange): string {
  switch (c.type) {
    case "added":
      return c.name;
    case "removed":
      return c.name;
    case "moved":
      return `${c.name}: pozycja ${c.from} → ${c.to}`;
    case "name":
      return `Nazwa: „${c.from}” → „${c.to}”`;
    case "shortName":
      return `Skrót: ${c.from ? `„${c.from}”` : "brak"} → ${c.to ? `„${c.to}”` : "brak"}`;
    case "public":
      return c.to ? "Plan stał się publiczny" : "Plan stał się prywatny";
  }
}

function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
}

type Screen = { kind: "list" } | { kind: "detail"; version: number } | { kind: "changes" };

const card = { background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" } as const;

function Back({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="border-none bg-transparent p-0 mb-3 cursor-pointer text-[14px] font-bold min-h-[44px]"
      style={{ color: "var(--gg-a1)" }}
    >
      ‹ {label}
    </button>
  );
}

function ChangeList({ changes }: { changes: PlanChange[] | null }) {
  return (
    <ul className="list-none m-0 p-0 flex flex-col gap-1">
      {changes === null ? (
        <li className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Wersja początkowa, bez zmian do pokazania</li>
      ) : changes.length === 0 ? (
        <li className="text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Bez zmian w ćwiczeniach i nazwie</li>
      ) : (
        changes.map((c, idx) => (
          <li key={idx} className="text-[13px] flex gap-2" style={{ color: "var(--gg-text)" }}>
            <span className="font-bold w-3 shrink-0 text-center" style={{ color: CHANGE_STYLE[c.type].color }}>
              {CHANGE_STYLE[c.type].sign}
            </span>
            <span className="min-w-0 break-words">{describeChange(c)}</span>
          </li>
        ))
      )}
    </ul>
  );
}

/**
 * "Wersje" of a plan (ADR 052): a list of versions (current first) -> a version's detail (exercises, results, workouts)
 * -> "Historia zmian" (what changed between versions). Back returns one step. Mirrors mobile PlanVersionsModal.
 */
export function PlanVersionsModal({ planId, onClose, onOpenWorkout }: PlanVersionsModalProps) {
  const { getPlanHistory } = useData();
  const [versions, setVersions] = useState<WorkoutPlanVersion[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<Screen>({ kind: "list" });

  useEffect(() => {
    let cancelled = false;
    getPlanHistory(planId)
      .then((v) => !cancelled && setVersions(v))
      .catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : "Błąd"));
    return () => {
      cancelled = true;
    };
  }, [planId, getPlanHistory]);

  const summaries = versions ? versionSummaries(versions) : [];
  const detail = view.kind === "detail" ? versions?.find((v) => v.version === view.version) : undefined;
  const summary = detail ? summaries.find((s) => s.version === detail.version) : undefined;
  const title = view.kind === "changes" ? "Historia zmian" : detail ? `Wersja ${detail.version}` : "Wersje planu";
  const subtitle = view.kind === "changes" ? "Co zmieniło się między wersjami" : detail ? undefined : "Dotknij wersji, by zobaczyć szczegóły";

  const changesOf = (ver: WorkoutPlanVersion) => {
    const older = (versions ?? []).filter((v) => v.version < ver.version).sort((x, y) => y.version - x.version)[0];
    return older ? diffVersions(older, ver) : null;
  };

  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={subtitle}>
      <div className="max-h-[65vh] overflow-y-auto -mx-1 px-1">
        {error && <p className="text-[13px] m-0" style={{ color: "var(--gg-error)" }}>{error}</p>}
        {!error && !versions && <p className="text-[13px] m-0" style={{ color: "var(--gg-text-muted)" }}>Ładowanie…</p>}

        {versions && view.kind === "list" && (
          <>
            {summaries.map((s) => (
              <button
                key={s.version}
                type="button"
                data-testid={`plan-version-${s.version}`}
                onClick={() => setView({ kind: "detail", version: s.version })}
                className="w-full mb-2.5 rounded-[12px] p-3.5 cursor-pointer text-left block"
                style={s.isCurrent ? { ...card, border: "1px solid var(--gg-a1)" } : card}
              >
                <span className="flex items-center justify-between gap-2">
                  <span className="font-barlow font-bold text-[16px]" style={{ color: "var(--gg-text)" }}>
                    Wersja {s.version}
                    {s.isCurrent && (
                      <span className="ml-2 text-label font-bold" style={{ color: "var(--gg-a1)" }}>Bieżąca</span>
                    )}
                  </span>
                  <span aria-hidden style={{ color: "var(--gg-text-muted)" }}>›</span>
                </span>
                <span className="block text-[13px] mt-1 num-tabular" style={{ color: "var(--gg-text-sub)" }}>
                  {versionRangeLabel(s.from, s.to, formatDay)}
                </span>
                <span className="block text-[13px] mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
                  {workoutCountLabel(s.workoutCount)}
                </span>
              </button>
            ))}
            {summaries.length > 1 && (
              <button
                type="button"
                onClick={() => setView({ kind: "changes" })}
                className="w-full border-none bg-transparent p-0 min-h-[44px] cursor-pointer text-[14px] font-bold"
                style={{ color: "var(--gg-a1)" }}
              >
                Historia zmian ›
              </button>
            )}
          </>
        )}

        {versions && view.kind === "changes" && (
          <>
            <Back label="Wersje" onClick={() => setView({ kind: "list" })} />
            {summaries.map((s) => {
              const ver = versions.find((v) => v.version === s.version)!;
              return (
                <div key={s.version} className="mb-2.5 rounded-[12px] p-3.5" style={card}>
                  <p className="font-barlow font-bold text-[15px] m-0 mb-2" style={{ color: "var(--gg-text)" }}>
                    Wersja {s.version}
                    {s.isCurrent && <span className="ml-2 text-label font-bold" style={{ color: "var(--gg-a1)" }}>Bieżąca</span>}
                  </p>
                  <ChangeList changes={changesOf(ver)} />
                </div>
              );
            })}
          </>
        )}

        {versions && view.kind === "detail" && detail && summary && (
          <>
            <Back label="Wersje" onClick={() => setView({ kind: "list" })} />
            <p className="text-[13px] m-0 mb-3 num-tabular" style={{ color: "var(--gg-text-sub)" }}>
              {summary.isCurrent && <span className="font-bold" style={{ color: "var(--gg-a1)" }}>Bieżąca · </span>}
              {versionRangeLabel(summary.from, summary.to, formatDay)}
            </p>

            <div className="rounded-[12px] p-3.5 mb-2.5 flex flex-col gap-1 text-[13px]" style={card}>
              <p className="text-label font-bold m-0" style={{ color: "var(--gg-text-muted)" }}>Wyniki</p>
              <span style={{ color: "var(--gg-text)" }}>{workoutCountLabel(summary.workoutCount)}</span>
              {summary.workoutCount > 0 && (
                <>
                  <span style={{ color: "var(--gg-text)" }}>{setCountLabel(summary.setCount)} łącznie</span>
                  <span style={{ color: "var(--gg-text-sub)" }}>Ostatni trening: {formatDay(summary.lastWorkoutDate!)}</span>
                </>
              )}
            </div>

            <div className="rounded-[12px] p-3.5 mb-2.5" style={card}>
              <p className="text-label font-bold m-0 mb-1.5" style={{ color: "var(--gg-text-muted)" }}>
                Ćwiczenia ({detail.exercises.length})
              </p>
              <ol className="m-0 pl-5 text-[13px] flex flex-col gap-0.5" style={{ color: "var(--gg-text)" }}>
                {detail.exercises.map((e) => (
                  <li key={e.exerciseId}>{e.name}</li>
                ))}
              </ol>
            </div>

            <div className="rounded-[12px] p-3.5 mb-2.5" style={card}>
              <p className="text-label font-bold m-0 mb-1.5" style={{ color: "var(--gg-text-muted)" }}>
                Treningi na tej wersji ({detail.workouts.length})
              </p>
              {detail.workouts.length === 0 ? (
                <p className="text-[13px] m-0" style={{ color: "var(--gg-text-muted)" }}>Brak treningów</p>
              ) : (
                <ul className="list-none m-0 p-0 flex flex-col gap-1">
                  {detail.workouts.map((w) => (
                    <li key={w.id}>
                      <button
                        type="button"
                        onClick={() => { onClose(); onOpenWorkout?.(w.id); }}
                        className="w-full flex items-baseline justify-between gap-2 border-none bg-transparent p-0 py-2 cursor-pointer text-left text-[13px]"
                        style={{ color: "var(--gg-text)" }}
                      >
                        <span className="min-w-0 break-words">{w.workoutName ?? "Trening"}</span>
                        <span className="num-tabular shrink-0" style={{ color: "var(--gg-text-muted)" }}>
                          {formatDay(w.workoutDate)} · {setCountLabel(w.setCount)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={() => setView({ kind: "changes" })}
              className="w-full border-none bg-transparent p-0 min-h-[44px] cursor-pointer text-[14px] font-bold"
              style={{ color: "var(--gg-a1)" }}
            >
              Co się zmieniło ›
            </button>
          </>
        )}
      </div>
    </Modal>
  );
}
