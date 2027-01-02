import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { visibleTo } from "@/features/exercises/musclePick";
import { useViewScroll } from "@/hooks/useViewScroll";
import type { Exercise, WorkoutPlan } from "@/types";
import { Button, ConfirmModal, EmptyState, FormField, IconButton, Modal, ScreenHeader, TextField } from "@/components/ui";
import { groupPlanDays, newProgramError, programVersion, type PlanGroup } from "@/utils/planDays";
import { planTabs } from "@/utils/planTabs";
import { useAdminPlace } from "@/utils/adminPlace";
import { adminDrafts } from "@/utils/coachDrafts";
import { plural } from "@/utils/plural";
import { showToast } from "@/utils/toast";
import { ClientPlanEditor } from "./ClientPlanEditor";
import { ClientProgress } from "./ClientProgress";
import { ClientSettings } from "./ClientSettings";
import { copyAsDraft, discardDraft, draftFromGroup, emptyDraft, loadDrafts, withoutUnknownAlternatives, type ClientDraft } from "./clientPlanDraft";
import { coachApi, type ClientPlans, type CoachClient, type PersonApi } from "./coachApi";
import { message, shortDate, WORDS, type Role } from "./coachText";

const byName = (a: Exercise, b: Exercise) => a.name.localeCompare(b.name, "pl");

/** The admin looks more often than changes, so the exercises open without the editor. */
function PlanExercises({ group }: { group: PlanGroup<WorkoutPlan> }) {
  return (
    <details className="mt-1">
      <summary className="cursor-pointer py-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>Pokaż ćwiczenia</summary>
      {group.days.map((d) => (
        <div key={d.id} className="mb-3">
          {group.programId && <h4 className="m-0 text-[13px] font-bold" style={{ color: "var(--gg-text)" }}>{d.dayName || d.name}</h4>}
          <ol className="list-decimal m-0 mt-1 pl-5 text-[13px] flex flex-col gap-1" style={{ color: "var(--gg-text-sub)" }}>
            {d.items.map((i) => <li key={i.id}>{i.exercise.name}</li>)}
          </ol>
        </div>
      ))}
    </details>
  );
}

interface Props {
  /** No link = the admin panel. */
  client: Pick<CoachClient, "userId" | "firstName" | "lastName"> & { linkId?: string };
  api?: PersonApi;
  role?: Role;
  /** Under the name, above the tabs. */
  intro?: ReactNode;
  /** The admin's last tab, "Konto" (ADR 110). */
  account?: ReactNode;
  /** The tab to open on. */
  initialView?: "account";
  requestLeave: (action: () => void) => void;
  onBack: () => void;
}

/** One person: "Plan" (the plans, the active one first), "Postępy" and "Ustawienia" (ADR 174). A coach's trainee, or anyone in the admin panel (ADR 108). */
export function ClientScreen({ client, api = coachApi, role = "coach", intro, account, initialView, requestLeave, onBack }: Props) {
  const words = WORDS[role];
  const { user } = useAuth();
  const { exercises: merged, catalogue, plans: ownPlans, isLoading, isOnline } = useData();
  const ownExercises = catalogue ?? merged;
  const userId = user?.id ?? "";
  // Apart: "Podopieczni" drops a coach's drafts for people who are no longer trainees.
  const coachId = role === "admin" ? adminDrafts(userId) : userId;
  const clientId = client.userId;
  const [view, setView] = useState<"plan" | "progress" | "settings" | "account">(initialView ?? "plan");
  const [data, setData] = useState<ClientPlans | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ClientDraft | null>(null);
  useViewScroll(editing ? "editor" : "plans", editing ? 1 : 0);
  const person = `${client.firstName} ${client.lastName}`.trim();
  useAdminPlace(role !== "admin" ? null : editing
    ? { name: `plan ${editing.name}, ${person}`, editing: true }
    : { name: person, editing: false });
  const [menuFor, setMenuFor] = useState<PlanGroup<WorkoutPlan> | null>(null);
  const [deleting, setDeleting] = useState<PlanGroup<WorkoutPlan> | null>(null);
  const [asked, setAsked] = useState<"new" | "mine" | "ready" | "end" | null>(null);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const fresh = await api.clientPlans(clientId);
    setData(fresh);
    setError("");
    return fresh;
  }, [api, clientId]);
  useEffect(() => {
    load().catch((e) => setError(message(e)));
  }, [load]);

  // What the trainee can use: the shared exercises and their own, never the coach's private ones.
  const shared = useMemo(() => ownExercises.filter((e) => visibleTo(e, "")), [ownExercises]);
  const exercises = useMemo(() => [...shared, ...(data?.exercises ?? [])].sort(byName), [shared, data]);
  const reload = async () => {
    const fresh = await load();
    const ids = new Set([...shared, ...fresh.exercises].map((e) => e.id));
    return { ...fresh, isKnown: (id: string) => ids.has(id) };
  };

  const tabs = (
    <>
    {intro}
    <div role="group" aria-label={words.view} className="gg-tabs flex mb-5">
      {(["plan", "progress", "settings", "account"] as const).filter((v) => v !== "account" || account).map((v) => (
        <button key={v} type="button" aria-pressed={v === view} onClick={() => setView(v)} className="gg-tab flex-1 min-h-9 px-2 text-[13px] font-bold cursor-pointer transition-all">
          {{ plan: "Plan", progress: "Postępy", settings: "Ustawienia", account: "Konto" }[v]}
        </button>
      ))}
    </div>
    </>
  );
  if (view === "account" || view === "settings") {
    return (
      <div className="px-5 pt-6 pb-28 max-w-2xl mx-auto">
        <ScreenHeader title={`${client.firstName} ${client.lastName}`} onBack={onBack} />
        {tabs}
        {view === "settings" ? <ClientSettings clientId={clientId} api={api} role={role} /> : account}
      </div>
    );
  }
  if (view === "progress") return <ClientProgress client={client} api={api} tabs={tabs} onBack={onBack} />;
  if (error && !data) {
    return (
      <div className="px-5 pt-6 pb-28 max-w-2xl mx-auto">
        <ScreenHeader title={`${client.firstName} ${client.lastName}`} onBack={onBack} />
        {tabs}
        <div role="alert"><EmptyState title={error} /></div>
        <Button variant="secondary" fullWidth onClick={() => void load().catch((e) => setError(message(e)))}>Spróbuj ponownie</Button>
      </div>
    );
  }
  // Without the shared list every exercise would look like one the trainee does not have.
  if (!data || isLoading || ownExercises.length === 0) {
    return (
      <div className="px-5 pt-6 pb-28 max-w-2xl mx-auto">
        <ScreenHeader title={`${client.firstName} ${client.lastName}`} onBack={onBack} />
        {tabs}
        <p className="text-[14px]" style={{ color: "var(--gg-text-muted)" }}>Wczytywanie…</p>
      </div>
    );
  }

  const known = new Set(exercises.map((e) => e.id));
  const isKnown = (id: string) => known.has(id);
  const nameOf = (id: string) => ownExercises.find((e) => e.id === id)?.name;
  const open = (d: ClientDraft) => setEditing(withoutUnknownAlternatives(d, isKnown, nameOf));
  const groups = groupPlanDays(data.plans).sort((a, b) => Number(b.key === data.activePlanKey) - Number(a.key === data.activePlanKey));

  if (editing) {
    return (
      <ClientPlanEditor
        key={editing.key}
        clientId={clientId}
        clientName={client.firstName}
        coachId={coachId}
        api={api}
        role={role}
        initial={editing}
        exercises={exercises}
        activePlanKey={data.activePlanKey}
        planKeys={groups.map((g) => g.key)}
        reload={reload}
        requestLeave={requestLeave}
        onClose={() => {
          // The plans on screen are from before the send: nothing to edit until the new ones are here.
          setEditing(null);
          setData(null);
          load().catch((e) => setError(message(e)));
        }}
      />
    );
  }

  const drafts = loadDrafts(coachId, clientId);
  const draftOf = (key: string) => drafts.find((d) => d.key === key);
  const loose = drafts.filter((d) => !groups.some((g) => g.key === d.key));
  const own = planTabs(ownPlans, userId);
  const mine = groupPlanDays(own.mine);
  const ready = role === "admin" ? groupPlanDays(own.builtin) : [];
  const run = (action: Promise<unknown>, done: string) =>
    action.then(
      () => {
        showToast(done);
        return load().then(() => undefined, (e) => showToast(message(e)));
      },
      (e) => showToast(message(e)),
    );
  const create = () => {
    const problem = newProgramError(name, data.plans);
    if (problem) return setNameError(problem === "Masz już plan o tej nazwie" ? "Ta osoba ma już plan o tej nazwie" : problem);
    setAsked(null);
    setEditing(emptyDraft(name.trim()));
  };
  const end = async () => {
    setAsked(null);
    try {
      await coachApi.endLink(client.linkId!);
      drafts.forEach((d) => discardDraft(coachId, clientId, d.key));
      void coachApi.me().catch(() => undefined);
      onBack();
    } catch (e) {
      showToast(message(e));
    }
  };

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title={`${client.firstName} ${client.lastName}`} onBack={onBack} />
      {tabs}
      {groups.length + loose.length === 0 && <EmptyState title="Ta osoba nie ma jeszcze planu" description={words.empty} />}

      {groups.map((g) => {
        const active = g.key === data.activePlanKey;
        const changed = data.changedByClient[g.key];
        const draft = draftOf(g.key);
        return (
          <div key={g.key} data-plan={g.key} className="gg-card gg-look-plan mb-3" style={{ padding: "14px 16px" }}>
            <div className="flex items-start gap-2">
              <h3 className="flex-1 min-w-0 m-0 font-barlow font-bold text-[17px] line-clamp-2" style={{ color: "var(--gg-text)" }}>{g.name}</h3>
              {active && <span className="gg-chip text-label font-bold px-2 py-0.5 rounded-full" style={{ color: "var(--gg-a2)" }}>Aktywny</span>}
              {!active && (
                <IconButton label="Więcej" size={32} aria-haspopup="dialog" onClick={() => setMenuFor(g)}>
                  <span aria-hidden="true" style={{ fontSize: 18, lineHeight: 1, fontWeight: 700 }}>⋯</span>
                </IconButton>
              )}
            </div>
            <p className="m-0 mt-0.5 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
              Wersja {programVersion(g.days)}{g.programId && ` · ${g.days.length} ${plural(g.days.length, "dzień", "dni", "dni")}`}
            </p>
            {changed && <p className="m-0 mt-1 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>{words.changed} {shortDate(changed)}</p>}
            {draft && <p className="m-0 mt-1 text-[13px] font-bold" style={{ color: "var(--gg-a2)" }}>Niewysłany szkic</p>}
            {role === "admin" && <PlanExercises group={g} />}
            <div className="flex gap-2 mt-3">
              <Button variant={active ? "primary" : "secondary"} className="flex-1 whitespace-nowrap" onClick={() => open(draft ?? draftFromGroup(g, isKnown))}>Edytuj plan</Button>
              {!active && (
                <Button variant="secondary" className="flex-1 whitespace-nowrap" onClick={() => void run(api.setActivePlan(clientId, g.key), `Aktywny plan: ${g.name}`)}>Ustaw jako aktywny</Button>
              )}
            </div>
          </div>
        );
      })}

      {loose.map((d) => (
        <div key={d.key} data-plan={d.key} className="gg-card gg-look-plan mb-3" style={{ padding: "14px 16px" }}>
          <h3 className="m-0 font-barlow font-bold text-[17px] line-clamp-2" style={{ color: "var(--gg-text)" }}>{d.name}</h3>
          <p className="m-0 mt-1 text-[13px] font-bold" style={{ color: "var(--gg-a2)" }}>Niewysłany szkic</p>
          <div className="flex gap-2 mt-3">
            <Button variant="secondary" className="flex-1" onClick={() => open(d)}>Dokończ</Button>
            <Button variant="ghost" onClick={() => { discardDraft(coachId, clientId, d.key); setData({ ...data }); }}>Usuń szkic</Button>
          </div>
        </div>
      ))}

      <div className="flex flex-col gap-2.5 mt-5">
        <Button variant="secondary" fullWidth onClick={() => { setName(""); setNameError(null); setAsked("new"); }}>+ Nowy plan</Button>
        {ready.length > 0 && <Button variant="secondary" fullWidth onClick={() => setAsked("ready")}>Użyj gotowego planu</Button>}
        {mine.length > 0 && <Button variant="secondary" fullWidth onClick={() => setAsked("mine")}>Użyj mojego planu</Button>}
        {client.linkId && <Button variant="ghost" fullWidth disabled={!isOnline} onClick={() => setAsked("end")}>Zakończ współpracę</Button>}
      </div>

      <Modal isOpen={asked === "new"} onClose={() => setAsked(null)} title="Nowy plan" maxWidth="sm">
        <form onSubmit={(e) => { e.preventDefault(); create(); }}>
          <FormField label="Nazwa planu" error={nameError}>
            <TextField value={name} maxLength={60} onChange={(e) => { setName(e.target.value); setNameError(null); }} />
          </FormField>
          <Button type="submit" fullWidth className="mt-3">Dalej</Button>
        </form>
      </Modal>
      <Modal isOpen={asked === "mine" || asked === "ready"} onClose={() => setAsked(null)} title={asked === "ready" ? "Użyj gotowego planu" : "Użyj mojego planu"} subtitle={words.copy} maxWidth="sm">
        <div className="flex flex-col gap-2 overflow-y-auto" style={{ maxHeight: "50vh" }}>
          {(asked === "ready" ? ready : mine).map((g) => (
            <Button key={g.key} variant="secondary" fullWidth onClick={() => { setAsked(null); setEditing(copyAsDraft(g, isKnown, nameOf)); }}>{g.name}</Button>
          ))}
        </div>
      </Modal>
      <Modal isOpen={menuFor !== null} onClose={() => setMenuFor(null)} title={menuFor?.name ?? ""} maxWidth="sm">
        <Button variant="danger" fullWidth onClick={() => { setDeleting(menuFor); setMenuFor(null); }}>Usuń plan</Button>
      </Modal>
      <ConfirmModal
        title="Usuń plan"
        message={deleting && `Usunąć plan „${deleting.name}”? ${client.firstName} dostanie o tym wiadomość. Zrobione treningi zostają.`}
        confirmLabel="Usuń plan"
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          const g = deleting!;
          setDeleting(null);
          void run(api.deletePlan(clientId, g.key).then(() => discardDraft(coachId, clientId, g.key)), "Usunięto plan");
        }}
      />
      <ConfirmModal
        title="Zakończ współpracę"
        message={asked === "end" ? `Nie zobaczysz już planów ani treningów, które ma ${client.firstName}. Plany zostają u tej osoby, a Twoje niewysłane szkice znikną.` : null}
        confirmLabel="Zakończ współpracę"
        onClose={() => setAsked(null)}
        onConfirm={() => void end()}
      />
    </div>
  );
}
