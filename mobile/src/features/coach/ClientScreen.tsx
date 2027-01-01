import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { listAllPlans } from "@/db/repositories";
import type { Db } from "@/db/types";
import { plural } from "@/domain/formatters";
import { groupPlanDays, newProgramError, programVersion, type PlanGroup } from "@/domain/planDays";
import type { WorkoutPlan } from "@/domain/types";
import { useExercises } from "@/features/workouts/queries";
import { useDb, useDbQuery, useSync } from "@/providers";
import { fonts, useTheme } from "@/theme";
import { Button, ConfirmModal, EmptyState, FormField, Modal, ScreenContainer, ScreenHeader, Segments, showToast, TextField } from "@/ui";
import { ClientPlanEditor } from "./ClientPlanEditor";
import { ClientProgress } from "./ClientProgress";
import { ClientSettings } from "./ClientSettings";
import { copyAsDraft, discardDraft, draftFromGroup, emptyDraft, loadDrafts, withoutUnknownAlternatives, type ClientDraft } from "./clientPlanDraft";
import { useCoachApi, type ClientPlans } from "./coachApi";
import { CardTitle, LoadState, message, Note, shortDate, useCard } from "./parts";

const VIEWS = [
  { id: "plan", label: "Plan" },
  { id: "progress", label: "Postępy" },
  { id: "settings", label: "Ustawienia" },
] as const;

export interface ClientParams {
  linkId: string;
  userId: string;
  firstName: string;
  lastName: string;
}

const namesOf = (exercises: readonly { id: string; name: string }[]) => new Map(exercises.map((e) => [e.id, e.name]));

/** One trainee (ADR 074, PWA ClientScreen): "Plan" (the plans, the active one first), "Postępy" and "Ustawienia" (ADR 174). */
export function ClientScreen({ linkId, userId: clientId, firstName, lastName }: ClientParams) {
  const c = useTheme().theme.colors;
  const card = useCard();
  const router = useRouter();
  const api = useCoachApi();
  const { offline } = useSync();
  const { userId: coachId } = useDb();
  const ownExercises = useExercises();
  const ownPlans = useDbQuery(useCallback((db: Db) => listAllPlans(db).filter((p) => p.creatorUserId === coachId), [coachId]));
  const [view, setView] = useState<(typeof VIEWS)[number]["id"]>("plan");
  const [data, setData] = useState<ClientPlans | null>(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<ClientDraft | null>(null);
  const [deleting, setDeleting] = useState<PlanGroup<WorkoutPlan> | null>(null);
  const [asked, setAsked] = useState<"new" | "mine" | "end" | null>(null);
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);

  /** Only the newest question may answer: an older, slower one still has the plans from before a send. */
  const asking = useRef(0);
  const load = useCallback(async () => {
    const n = ++asking.current;
    try {
      const fresh = await api.clientPlans(clientId);
      if (n === asking.current) {
        setData(fresh);
        setError("");
      }
      return fresh;
    } catch (e) {
      if (n === asking.current) setError(message(e));
      throw e;
    }
  }, [api, clientId]);
  const show = useCallback(() => void load().catch(() => undefined), [load]);
  useEffect(show, [show]);

  // What the trainee can use: the shared exercises and their own, never the coach's private ones.
  const shared = useMemo(() => ownExercises.filter((e) => e.creatorUserId === null || e.creatorUserId === "1"), [ownExercises]);
  const exercises = useMemo(() => [...shared, ...(data?.exercises ?? [])] as typeof shared, [shared, data]);
  const reload = async () => {
    const fresh = await load();
    return { ...fresh, known: namesOf([...shared, ...fresh.exercises]) };
  };

  const back = () => (router.canGoBack() ? router.back() : router.replace("/clients"));
  const header = (
    <>
      <ScreenHeader title={`${firstName} ${lastName}`} onBack={back} />
      <View style={styles.tabs}>
        <Segments testID="client-view" options={VIEWS} value={view} onChange={setView} />
      </View>
    </>
  );
  if (view === "progress") return <ClientProgress clientId={clientId} header={header} />;
  if (view === "settings") {
    return (
      <ScreenContainer>
        {header}
        <ClientSettings clientId={clientId} />
      </ScreenContainer>
    );
  }
  // Without the shared list every exercise would look like one the trainee does not have.
  if (!data || shared.length === 0) {
    return (
      <ScreenContainer>
        {header}
        <LoadState error={data ? "" : error} onRetry={() => { setError(""); show(); }} />
      </ScreenContainer>
    );
  }

  const known = namesOf(exercises);
  const groups = groupPlanDays(data.plans).sort((a, b) => Number(b.key === data.activePlanKey) - Number(a.key === data.activePlanKey));

  if (editing) {
    return (
      <ClientPlanEditor
        key={editing.key}
        clientId={clientId}
        clientName={firstName}
        coachId={coachId}
        initial={editing}
        exercises={exercises}
        activePlanKey={data.activePlanKey}
        planKeys={groups.map((g) => g.key)}
        reload={reload}
        onClose={() => {
          // The plans on screen are from before the send: nothing to edit until the new ones are here.
          setEditing(null);
          setData(null);
          show();
        }}
      />
    );
  }

  const open = (d: ClientDraft) => setEditing(withoutUnknownAlternatives(d, known));
  const drafts = loadDrafts(coachId, clientId);
  const loose = drafts.filter((d) => !groups.some((g) => g.key === d.key));
  const mine = groupPlanDays(ownPlans);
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
      await api.endLink(linkId);
      drafts.forEach((d) => discardDraft(coachId, clientId, d.key));
      back();
    } catch (e) {
      showToast(message(e));
    }
  };

  return (
    <ScreenContainer>
      {header}
      {groups.length + loose.length === 0 ? <EmptyState title="Ta osoba nie ma jeszcze planu" description="Ułóż nowy albo użyj swojego." /> : null}

      {groups.map((g) => {
        const active = g.key === data.activePlanKey;
        const changed = data.changedByClient[g.key];
        const draft = drafts.find((d) => d.key === g.key);
        return (
          <View key={g.key} testID={`client-plan-${g.key}`} style={card}>
            <View style={styles.top}>
              <View style={styles.flex}>
                <CardTitle>{g.name}</CardTitle>
              </View>
              {active ? <Text style={[styles.badge, { color: c.a2, borderColor: c.a2 }]}>Aktywny</Text> : null}
            </View>
            <Note>{`Wersja ${programVersion(g.days)}${g.programId ? ` · ${g.days.length} ${plural(g.days.length, "dzień", "dni", "dni")}` : ""}`}</Note>
            {changed ? <Note tone="textSub">{`Zmieniony przez podopiecznego ${shortDate(changed)}`}</Note> : null}
            {draft ? <Note tone="a2">Niewysłany szkic</Note> : null}
            <View style={styles.actions}>
              <Button testID={`client-edit-${g.key}`} variant={active ? "primary" : "secondary"} fullWidth onPress={() => open(draft ?? draftFromGroup(g, known))}>
                Edytuj plan
              </Button>
              {active ? null : (
                <>
                  <Button testID={`client-activate-${g.key}`} variant="secondary" fullWidth onPress={() => void run(api.setActivePlan(clientId, g.key), `Aktywny plan: ${g.name}`)}>
                    Ustaw jako aktywny
                  </Button>
                  <Button testID={`client-delete-${g.key}`} variant="ghost" fullWidth onPress={() => setDeleting(g)}>
                    Usuń plan
                  </Button>
                </>
              )}
            </View>
          </View>
        );
      })}

      {loose.map((d) => (
        <View key={d.key} testID={`client-plan-${d.key}`} style={card}>
          <CardTitle>{d.name}</CardTitle>
          <Note tone="a2">Niewysłany szkic</Note>
          <View style={styles.actions}>
            <Button testID={`client-edit-${d.key}`} variant="secondary" fullWidth onPress={() => open(d)}>
              Dokończ
            </Button>
            <Button
              testID={`client-draft-delete-${d.key}`}
              variant="ghost"
              fullWidth
              onPress={() => {
                discardDraft(coachId, clientId, d.key);
                setData({ ...data }); // the drafts are read again
              }}
            >
              Usuń szkic
            </Button>
          </View>
        </View>
      ))}

      <View style={styles.more}>
        <Button
          testID="client-new-plan"
          variant="secondary"
          fullWidth
          onPress={() => {
            setName("");
            setNameError(null);
            setAsked("new");
          }}
        >
          + Nowy plan
        </Button>
        {mine.length > 0 ? (
          <Button testID="client-use-mine" variant="secondary" fullWidth onPress={() => setAsked("mine")}>
            Użyj mojego planu
          </Button>
        ) : null}
        <Button testID="client-end" variant="ghost" fullWidth disabled={offline} onPress={() => setAsked("end")}>
          Zakończ współpracę
        </Button>
      </View>

      <Modal isOpen={asked === "new"} onClose={() => setAsked(null)} title="Nowy plan" maxWidth="sm">
        <FormField label="Nazwa planu" error={nameError}>
          <TextField
            testID="client-new-name"
            value={name}
            maxLength={60}
            returnKeyType="done"
            onSubmitEditing={create}
            onChangeText={(v) => {
              setName(v);
              setNameError(null);
            }}
          />
        </FormField>
        <Button testID="client-new-submit" fullWidth onPress={create} style={styles.submit}>
          Dalej
        </Button>
      </Modal>
      <Modal isOpen={asked === "mine"} onClose={() => setAsked(null)} title="Użyj mojego planu" subtitle="Podopieczny dostanie własną kopię" maxWidth="sm">
        <ScrollView style={styles.shrink} contentContainerStyle={styles.list}>
          {mine.map((g) => (
            <Button
              key={g.key}
              variant="secondary"
              fullWidth
              onPress={() => {
                setAsked(null);
                setEditing(copyAsDraft(g, known, namesOf(ownExercises)));
              }}
            >
              {g.name}
            </Button>
          ))}
        </ScrollView>
      </Modal>
      <ConfirmModal
        title="Usuń plan"
        message={deleting && `Usunąć plan „${deleting.name}”? ${firstName} dostanie o tym wiadomość. Zrobione treningi zostają.`}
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
        message={asked === "end" ? `Nie zobaczysz już planów ani treningów, które ma ${firstName}. Plany zostają u tej osoby, a Twoje niewysłane szkice znikną.` : null}
        confirmLabel="Zakończ współpracę"
        onClose={() => setAsked(null)}
        onConfirm={() => void end()}
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  tabs: { marginBottom: 20 },
  top: { flexDirection: "row", alignItems: "flex-start", gap: 8 },
  badge: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 16, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, borderWidth: 1 },
  actions: { gap: 8, marginTop: 12 },
  more: { gap: 10, marginTop: 8 },
  submit: { marginTop: 12 },
  list: { gap: 8 },
});
