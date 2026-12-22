import { useEffect, useRef, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Button, FormField, IconButton, Modal, ScreenHeader, Switch, TextField } from "@/components/ui";
import { SortableDay } from "@/features/plans/components/PlanEditScreen";
import { PlanItemsEditor } from "@/features/plans/components/PlanItemsEditor";
import type { Exercise } from "@/types";
import { ApiResponseError } from "@/utils/account";
import { setFormDirty } from "@/utils/leaveGuard";
import { groupPlanDays } from "@/utils/planDays";
import { plural } from "@/utils/plural";
import { showToast } from "@/utils/toast";
import { discardDraft, draftChanges, draftError, draftFromGroup, draftNotice, hasChanges, newDay, publishBody, rebaseDraft, saveDraft, type ClientDraft, type DraftDay } from "./clientPlanDraft";
import { coachApi, type ClientPlans } from "./coachApi";
import { NoticeBody } from "./NoticeBody";

interface Props {
  clientId: string;
  clientName: string;
  coachId: string;
  initial: ClientDraft;
  /** Everything the trainee can use. */
  exercises: Exercise[];
  isActive: boolean;
  reload: () => Promise<ClientPlans>;
  requestLeave: (action: () => void) => void;
  onClose: () => void;
}

/** The coach's editor (ADR 074): changes gather in a draft and go to the trainee together. */
export function ClientPlanEditor({ clientId, clientName, coachId, initial, exercises, isActive, reload, requestLeave, onClose }: Props) {
  const [draft, setDraft] = useState(initial);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const [summary, setSummary] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [activate, setActivate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const formId = useRef(Symbol("coach-draft"));
  const sent = useRef(false);
  const known = new Set(exercises.map((e) => e.id));
  const isKnown = (id: string) => known.has(id);
  const changed = hasChanges(draft);

  const send = async (toSend: ClientDraft): Promise<boolean> => {
    const problem = draftError(toSend, isKnown);
    setError(problem);
    if (problem) {
      setSummary(false);
      return false;
    }
    setBusy(true);
    try {
      const { version } = await coachApi.publish(clientId, publishBody(toSend, activate));
      sent.current = true;
      discardDraft(coachId, clientId, toSend.key);
      setFormDirty(formId.current, false);
      showToast(version && version > 1 ? `Wysłano. Plan ma teraz wersję ${version}.` : "Wysłano plan");
      return true;
    } catch (e) {
      setSummary(false);
      // 409: the trainee changed the plan; 404: they deleted it.
      if (e instanceof ApiResponseError && (e.status === 409 || e.status === 404)) setConflict(true);
      else setError(e instanceof Error ? e.message : "Nie udało się wysłać. Spróbuj ponownie.");
      return false;
    } finally {
      setBusy(false);
    }
  };
  const latestSend = useRef(() => send(draft));
  useEffect(() => {
    latestSend.current = () => send(draft);
  });

  // The draft is kept in the browser from the first change on.
  useEffect(() => {
    if (sent.current) return;
    if (!changed) discardDraft(coachId, clientId, draft.key);
    else if (!saveDraft(coachId, clientId, draft)) showToast("Przeglądarka nie zapisała szkicu. Wyślij zmiany przed wyjściem.");
  }, [draft, changed, coachId, clientId]);
  useEffect(() => {
    const id = formId.current;
    setFormDirty(id, changed && !sent.current, () => latestSend.current(), true);
    return () => setFormDirty(id, false);
  }, [changed]);

  const currentGroup = async () => groupPlanDays((await reload()).plans).find((g) => g.key === draft.planKey) ?? null;
  const resolve = async (keepMine: boolean) => {
    setBusy(true);
    try {
      const now = await currentGroup();
      setConflict(false);
      if (keepMine) {
        const mine = rebaseDraft(draft, now, isKnown);
        setDraft(mine);
        if (await send(mine)) onClose();
      } else if (now) {
        setDraft(draftFromGroup(now, isKnown));
        setDayKey(null);
      } else {
        sent.current = true;
        discardDraft(coachId, clientId, draft.key);
        setFormDirty(formId.current, false);
        onClose();
      }
    } catch (e) {
      setConflict(false);
      setError(e instanceof Error ? e.message : "Nie udało się wczytać planu.");
    } finally {
      setBusy(false);
    }
  };

  const setDays = (update: (days: DraftDay[]) => DraftDay[]) => {
    setError(null);
    setDraft((d) => ({ ...d, days: update(d.days) }));
  };
  const setDay = (key: string, update: (day: DraftDay) => DraftDay) => setDays((days) => days.map((d) => (d.key === key ? update(d) : d)));
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }), useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }));
  const onDragEnd = ({ active, over }: DragEndEvent) =>
    over && setDays((days) => arrayMove(days, days.findIndex((d) => d.key === active.id), days.findIndex((d) => d.key === over.id)));

  const problem = error && (
    <p role="alert" className="m-0 mb-4 text-[14px] font-medium" style={{ color: "var(--gg-error)" }}>{error}</p>
  );
  const items = (day: DraftDay) => (
    <PlanItemsEditor items={day.items} onChange={(update) => setDay(day.key, (d) => ({ ...d, items: update(d.items) }))} exercises={exercises} foreign />
  );

  const day = draft.days.find((d) => d.key === dayKey);
  if (day) {
    return (
      <div className="px-5 pt-6 pb-28 max-w-2xl mx-auto">
        <ScreenHeader title="Dzień planu" onBack={() => setDayKey(null)} />
        <FormField label="Nazwa dnia">
          <TextField value={day.name} maxLength={40} placeholder="np. Trening A, Nogi" onChange={(e) => setDay(day.key, (d) => ({ ...d, name: e.target.value }))} />
        </FormField>
        {items(day)}
        <Button size="lg" fullWidth className="mt-5" onClick={() => setDayKey(null)}>Gotowe</Button>
      </div>
    );
  }

  const menuDay = draft.days.find((d) => d.key === menuKey);
  const count = draftChanges(draft).days.length;
  const addDay = () => {
    const d = newDay("");
    setDays((days) => [...days, d]);
    setDayKey(d.key);
  };

  return (
    <div className="px-5 pt-6 pb-28 max-w-2xl mx-auto">
      <ScreenHeader title={draft.planKey ? "Edytuj plan" : "Nowy plan"} label={clientName} onBack={() => requestLeave(onClose)} />
      {problem}
      <FormField label="Nazwa planu">
        <TextField value={draft.name} maxLength={draft.oneDay ? 100 : 60} onChange={(e) => { setError(null); setDraft({ ...draft, name: e.target.value }); }} />
      </FormField>

      {draft.oneDay ? (
        items(draft.days[0]!)
      ) : (
        <>
          <h2 className="text-label font-bold uppercase tracking-wider mb-2" style={{ color: "var(--gg-text-muted)" }}>Dni</h2>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
            <SortableContext items={draft.days.map((d) => d.key)} strategy={verticalListSortingStrategy}>
              {draft.days.map((d) => (
                <SortableDay key={d.key} id={d.key}>
                  {(handle) => (
                    <div className="gg-card gg-look-plan flex items-center gap-2" style={{ padding: "10px 12px", marginBottom: 10 }}>
                      {handle}
                      <div className="flex-1 min-w-0">
                        <h3 className="m-0 font-barlow font-bold text-[16px] line-clamp-2" style={{ color: "var(--gg-text)" }}>{d.name.trim() || "Dzień bez nazwy"}</h3>
                        <p className="m-0 mt-0.5 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
                          {d.items.length} {plural(d.items.length, "ćwiczenie", "ćwiczenia", "ćwiczeń")}{d.optional && " · Dodatkowy"}
                        </p>
                      </div>
                      <Button variant="secondary" size="sm" onClick={() => setDayKey(d.key)}>Edytuj</Button>
                      <IconButton label="Więcej" size={44} aria-haspopup="dialog" onClick={() => setMenuKey(d.key)}>
                        <span aria-hidden="true" style={{ fontSize: 20, lineHeight: 1, fontWeight: 700 }}>⋯</span>
                      </IconButton>
                    </div>
                  )}
                </SortableDay>
              ))}
            </SortableContext>
          </DndContext>
          <Button variant="secondary" fullWidth onClick={addDay}>+ Dodaj dzień</Button>
        </>
      )}

      <div className="mt-6">
        <Button
          size="lg"
          fullWidth
          disabled={!changed}
          loading={busy}
          loadingText="Wysyłanie..."
          onClick={() => {
            const fix = draftError(draft, isKnown);
            setError(fix);
            if (!fix) setSummary(true);
          }}
        >
          Wyślij podopiecznemu{draft.planKey !== null && count > 0 && ` · ${count} ${plural(count, "zmieniony dzień", "zmienione dni", "zmienionych dni")}`}
        </Button>
      </div>

      <Modal isOpen={menuDay !== undefined} onClose={() => setMenuKey(null)} title={menuDay?.name || "Dzień"} maxWidth="sm">
        <div className="flex flex-col gap-2">
          <Button variant="secondary" fullWidth onClick={() => { setDay(menuKey!, (d) => ({ ...d, optional: !d.optional })); setMenuKey(null); }}>
            {menuDay?.optional ? "Oznacz jako zwykły" : "Oznacz jako dodatkowy"}
          </Button>
          <Button variant="danger" fullWidth onClick={() => { setDays((days) => days.filter((d) => d.key !== menuKey)); setMenuKey(null); }}>Usuń dzień</Button>
        </div>
      </Modal>
      <Modal isOpen={summary} onClose={() => !busy && setSummary(false)} title="Podsumowanie" subtitle="Tak zobaczy to podopieczny" maxWidth="sm">
        <div className="overflow-y-auto" style={{ maxHeight: "50vh" }}>
          <NoticeBody text={draftNotice(draft, activate)} />
        </div>
        {!isActive && <Switch checked={activate} onChange={setActivate} label="Ustaw jako aktywny plan" className="mt-4" />}
        <Button fullWidth className="mt-5" loading={busy} loadingText="Wysyłanie..." onClick={() => void send(draft).then((done) => done && onClose())}>Wyślij</Button>
      </Modal>
      <Modal isOpen={conflict} onClose={() => !busy && setConflict(false)} title="Plan się zmienił" maxWidth="sm">
        <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Plan zmienił się w trakcie edycji. {clientName} ma go już w innej postaci niż ta, na której powstały Twoje zmiany.</p>
        <div className="flex flex-col gap-2.5 mt-5">
          <Button fullWidth disabled={busy} onClick={() => void resolve(false)}>Wczytaj aktualny plan</Button>
          <Button variant="secondary" fullWidth disabled={busy} onClick={() => void resolve(true)}>Zastąp moją wersją</Button>
        </div>
      </Modal>
    </div>
  );
}
