import { useEffect, useRef, useState } from "react";
import { DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, arrayMove, sortableKeyboardCoordinates, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Button, ConfirmModal, FormField, IconButton, Modal, ScreenHeader, Switch, TextField } from "@/components/ui";
import { SortableDay } from "@/features/plans/components/PlanEditScreen";
import { PlanItemsEditor } from "@/features/plans/components/PlanItemsEditor";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useViewScroll } from "@/hooks/useViewScroll";
import type { Exercise } from "@/types";
import { ApiResponseError, OfflineError } from "@/utils/account";
import { setFormDirty } from "@/utils/leaveGuard";
import { groupPlanDays } from "@/utils/planDays";
import { plural } from "@/utils/plural";
import { showToast } from "@/utils/toast";
import { discardDraft, draftChanges, draftError, draftFromGroup, draftNotice, hasChanges, isSamePlan, newDay, publishBody, rebaseDraft, saveDraft, type ClientDraft, type DraftDay } from "./clientPlanDraft";
import type { ClientPlans, PersonApi } from "./coachApi";
import { WORDS, type Role } from "./coachText";
import { NoticeBody } from "./NoticeBody";
import { useClientSets } from "./useClientSets";

interface Props {
  clientId: string;
  clientName: string;
  /** Whose drafts these are in this browser. */
  coachId: string;
  api: PersonApi;
  role: Role;
  initial: ClientDraft;
  /** Everything the trainee can use. */
  exercises: Exercise[];
  activePlanKey: string | null;
  /** The plans the trainee has when the editor opens. */
  planKeys: string[];
  /** Reads the trainee's plans again, with what they can use now. */
  reload: () => Promise<ClientPlans & { isKnown: (exerciseId: string) => boolean }>;
  requestLeave: (action: () => void) => void;
  onClose: () => void;
}

/** The editor of someone else's plan (ADR 074, 108): changes gather in a draft and go to that person together. */
export function ClientPlanEditor({ clientId, clientName, coachId, api, role, initial, exercises, activePlanKey, planKeys, reload, requestLeave, onClose }: Props) {
  const words = WORDS[role];
  const sets = useClientSets(api, clientId, exercises);
  const [draft, setDraft] = useState(initial);
  const [dayKey, setDayKey] = useState<string | null>(null);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const [summary, setSummary] = useState(false);
  /** "changed" = the trainee changed the plan meanwhile, "gone" = they deleted it. */
  const [conflict, setConflict] = useState<"changed" | "gone" | null>(null);
  const [hadBefore] = useState(planKeys);
  const [activate, setActivate] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  /** The browser keeps the draft; false = leaving would lose it. */
  const [kept, setKept] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useBackLayer(true, () => (dayKey ? setDayKey(null) : requestLeave(onClose)), "inner");
  useBackLayer(dayKey !== null, () => setDayKey(null), "inner");
  useViewScroll(dayKey ?? "plan", dayKey ? 1 : 0);
  const formId = useRef(Symbol("coach-draft"));
  const sent = useRef(false);
  const known = new Set(exercises.map((e) => e.id));
  const isKnown = (id: string) => known.has(id);
  const changed = hasChanges(draft);

  /** Sent or given up: the draft goes and the editor closes. */
  const finish = () => {
    sent.current = true;
    discardDraft(coachId, clientId, draft.key);
    setFormDirty(formId.current, false);
    onClose();
  };
  /** The server may have saved a send whose answer never came; sending again would make a second version and message. */
  const savedBefore = async (toSend: ClientDraft, e: unknown): Promise<boolean> => {
    if (!(e instanceof OfflineError || (e instanceof ApiResponseError && [400, 404, 409].includes(e.status)))) return false;
    try {
      const now = await reload();
      return groupPlanDays(now.plans).some(
        (g) => (toSend.planKey === null ? !hadBefore.includes(g.key) : g.key === toSend.planKey) && isSamePlan(toSend, g, now.isKnown) && (!activate || g.key === now.activePlanKey),
      );
    } catch {
      return false;
    }
  };
  const send = async (toSend: ClientDraft): Promise<boolean> => {
    const problem = draftError(toSend, isKnown);
    setError(problem);
    if (problem) {
      setSummary(false);
      setDayKey(null);
      return false;
    }
    setBusy(true);
    try {
      const { version } = await api.publish(clientId, publishBody(toSend, activate));
      showToast(version && version > 1 ? `Wysłano. Plan ma teraz wersję ${version}.` : "Wysłano plan");
      finish();
      return true;
    } catch (e) {
      if (await savedBefore(toSend, e)) {
        showToast("Wysłano plan");
        finish();
        return true;
      }
      setSummary(false);
      setDayKey(null); // the reason and the choice are on the plan's view
      if (e instanceof ApiResponseError && (e.status === 409 || e.status === 404)) setConflict(e.status === 404 ? "gone" : "changed");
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
    if (!changed) return discardDraft(coachId, clientId, draft.key);
    setKept(saveDraft(coachId, clientId, draft));
  }, [draft, changed, coachId, clientId]);
  useEffect(() => {
    const id = formId.current;
    // A draft the browser cannot keep: the question must not offer "Zapisz", which here would send the plan.
    setFormDirty(id, changed && !sent.current, kept ? () => latestSend.current() : null, kept);
    return () => setFormDirty(id, false);
  }, [changed, kept]);
  useEffect(() => {
    if (kept || !changed) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed, kept]);
  useEffect(() => {
    if (!kept) showToast("Przeglądarka nie zapisała szkicu. Wyślij zmiany przed wyjściem.");
  }, [kept]);

  const resolve = async (keepMine: boolean, discard = false) => {
    setBusy(true);
    try {
      const fresh = await reload();
      const now = groupPlanDays(fresh.plans).find((g) => g.key === draft.planKey) ?? null;
      setConflict(null);
      if (keepMine) {
        const mine = rebaseDraft(draft, now, fresh.isKnown);
        setDraft(mine);
        if (now) await send(mine);
        else {
          // The trainee deleted the plan: it goes as a new one, active again if it was.
          setActivate(draft.planKey === activePlanKey);
          setSummary(true);
        }
      } else if (now) {
        setDraft(draftFromGroup(now, fresh.isKnown));
      } else if (discard) finish();
      else setConflict("gone"); // deleted since the question: the draft is the only copy left
    } catch (e) {
      setConflict(null);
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
    <>
      <PlanItemsEditor items={day.items} onChange={(update) => setDay(day.key, (d) => ({ ...d, items: update(d.items) }))} exercises={exercises} foreign rowExtra={sets.rowExtra} />
      {day.items.length > 0 && sets.note}
      {sets.window}
    </>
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
      {draft.note && <p className="m-0 mb-4 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{draft.note}</p>}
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
        {problem}
        <Button
          size="lg"
          fullWidth
          disabled={!changed}
          loading={busy}
          loadingText="Wysyłanie…"
          onClick={() => {
            const fix = draftError(draft, isKnown);
            setError(fix);
            if (!fix) setSummary(true);
          }}
        >
          {words.submit}{draft.planKey !== null && count > 0 && ` · ${count} ${plural(count, "zmieniony dzień", "zmienione dni", "zmienionych dni")}`}
        </Button>
        {changed && draft.planKey !== null && (
          <Button variant="ghost" fullWidth className="mt-2.5" disabled={busy} onClick={() => setDiscarding(true)}>Odrzuć zmiany</Button>
        )}
      </div>

      <Modal isOpen={menuDay !== undefined} onClose={() => setMenuKey(null)} title={menuDay?.name || "Dzień"} maxWidth="sm">
        <div className="flex flex-col gap-2">
          <Button variant="secondary" fullWidth onClick={() => { setDay(menuKey!, (d) => ({ ...d, optional: !d.optional })); setMenuKey(null); }}>
            {menuDay?.optional ? "Oznacz jako zwykły" : "Oznacz jako dodatkowy"}
          </Button>
          <Button variant="danger" fullWidth onClick={() => { setDays((days) => days.filter((d) => d.key !== menuKey)); setMenuKey(null); }}>Usuń dzień</Button>
        </div>
      </Modal>
      <Modal isOpen={summary} onClose={() => !busy && setSummary(false)} title="Podsumowanie" subtitle={words.preview} maxWidth="sm">
        <div className="overflow-y-auto" style={{ maxHeight: "50vh" }}>
          <NoticeBody text={draftNotice(draft, activate)} />
        </div>
        {(draft.planKey === null || draft.planKey !== activePlanKey) && <Switch checked={activate} onChange={setActivate} label="Ustaw jako aktywny" className="mt-4" />}
        <Button fullWidth className="mt-5" loading={busy} loadingText="Wysyłanie…" onClick={() => void send(draft)}>Wyślij</Button>
      </Modal>
      <ConfirmModal
        title="Odrzuć zmiany"
        message={discarding ? words.discard : null}
        confirmLabel="Odrzuć zmiany"
        onClose={() => setDiscarding(false)}
        onConfirm={() => {
          setDiscarding(false);
          void resolve(false, true);
        }}
      />
      <Modal isOpen={conflict === "changed"} onClose={() => !busy && setConflict(null)} title="Plan się zmienił" maxWidth="sm">
        <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Plan zmienił się w trakcie edycji. {clientName} ma go już w innej postaci niż ta, na której powstały Twoje zmiany.</p>
        <div className="flex flex-col gap-2.5 mt-5">
          <Button fullWidth disabled={busy} onClick={() => void resolve(false)}>Wczytaj aktualny plan</Button>
          <Button variant="secondary" fullWidth disabled={busy} onClick={() => void resolve(true)}>Zastąp moją wersją</Button>
        </div>
      </Modal>
      <Modal isOpen={conflict === "gone"} onClose={() => !busy && setConflict(null)} title="Plan usunięty" maxWidth="sm">
        <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{clientName} nie ma już tego planu. Twoje zmiany są w szkicu.</p>
        <div className="flex flex-col gap-2.5 mt-5">
          <Button fullWidth disabled={busy} onClick={() => void resolve(true)}>Wyślij jako nowy plan</Button>
          <Button variant="danger" fullWidth disabled={busy} onClick={finish}>Usuń szkic</Button>
        </div>
      </Modal>
    </div>
  );
}
