import { Button, Modal } from "@/components/ui";
import { planSideChanges, savedAtLabel, type PlanSideChange } from "@/utils/planChanged";
import type { WorkoutPlan } from "@/types";
import { draftFromPlan, type PlanDraft } from "../planDraft";

interface PlanChangedModalProps {
  /** The day (or one-day plan) as it is now; null keeps the window closed. */
  now: WorkoutPlan | null;
  /** As it was when the edit started; both lists say what changed since. */
  base: WorkoutPlan | null | undefined;
  mine: PlanDraft | null | undefined;
  onLoadNew: () => void;
  onSaveMine: () => void;
  /** Back to the edit, nothing saved or lost. */
  onClose: () => void;
}

const SIGN_COLOR = { "+": "var(--gg-success)", "−": "var(--gg-error)", "↕": "var(--gg-text-sub)", "✎": "var(--gg-text-sub)" };
const SIGN_WORD = { "+": "Dodane: ", "−": "Usunięte: ", "↕": "", "✎": "" };
const SHOWN = 4;

const side = (d: PlanDraft) => ({ ...d, items: d.items.map((i) => ({ ...i, alternativeIds: i.alternativeExerciseIds ?? [], supersetGroup: i.supersetGroup ?? null })) });

function Version({ title, when, changes, action, onPick }: { title: string; when: string; changes: PlanSideChange[]; action: string; onPick: () => void }) {
  const shown = changes.length > SHOWN + 1 ? changes.slice(0, SHOWN) : changes;
  return (
    <section aria-label={title} className="rounded-2xl p-4" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border)" }}>
      <div className="flex items-baseline justify-between gap-3">
        <h4 className="m-0 text-[16px] font-bold" style={{ color: "var(--gg-text)" }}>{title}</h4>
        <span className="text-[12px] shrink-0" style={{ color: "var(--gg-text-muted)" }}>{when}</span>
      </div>
      <ul className="list-none m-0 mt-2 mb-4 p-0 flex flex-col gap-1 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
        {shown.map((c) => (
          <li key={c.sign + c.text} className="flex gap-2">
            <span aria-hidden="true" className="w-4 shrink-0 text-center font-bold" style={{ color: SIGN_COLOR[c.sign] }}>{c.sign}</span>
            <span className="min-w-0 [overflow-wrap:anywhere]"><span className="sr-only">{SIGN_WORD[c.sign]}</span>{c.text}</span>
          </li>
        ))}
        {shown.length < changes.length && <li className="pl-6">i jeszcze {changes.length - shown.length}</li>}
        {changes.length === 0 && <li>Bez zmian</li>}
      </ul>
      <Button variant="secondary" fullWidth onClick={onPick}>{action}</Button>
    </section>
  );
}

/** Saving a plan day somebody changed since the edit started: what each version changed, and which one stays (ADR 182). */
export function PlanChangedModal({ now, base, mine, onLoadNew, onSaveMine, onClose }: PlanChangedModalProps) {
  if (!now || !mine) return null;
  const from = side(draftFromPlan(base ?? now));
  return (
    <Modal isOpen onClose={onClose} title="Którą wersję zostawić?" maxWidth="sm">
      <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
        Podczas Twojej edycji „{now.dayName || now.name}” zmienił trener albo Ty na innym urządzeniu. Zostanie jedna wersja, druga przepadnie.
      </p>
      <div className="flex flex-col gap-3 mt-4">
        <Version title="Nowa wersja" when={savedAtLabel(now.updatedAt, new Date())} changes={planSideChanges(from, side(draftFromPlan(now)))} action="Weź nową" onPick={onLoadNew} />
        <Version title="Twoja wersja" when="niezapisana" changes={planSideChanges(from, side(mine))} action="Zapisz moją" onPick={onSaveMine} />
      </div>
    </Modal>
  );
}
