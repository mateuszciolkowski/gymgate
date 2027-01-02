import { usePreventRemove } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { HttpError, NetworkError, TimeoutError } from "@/api/errors";
import type { ExerciseRow } from "@/db/repositories";
import { plural } from "@/domain/formatters";
import { groupPlanDays } from "@/domain/planDays";
import { appendExercise, type PlanExerciseItem } from "@/domain/planDraft";
import { exerciseCountLabel } from "@/domain/planList";
import { ExerciseList } from "@/features/exercises/ExerciseList";
import { addAlternative } from "@/features/plans/draftStore";
import { PlanItemsEditor } from "@/features/plans/PlanItemsEditor";
import { ReorderList } from "@/features/plans/ReorderList";
import { fonts, useTheme } from "@/theme";
import { Button, confirmLeaveDraft, FormField, Icon, IconButton, LoadingBlock, Modal, ScreenHeader, showToast, Switch, TextField, useBarClearance } from "@/ui";
import { discardDraft, draftChanges, draftError, draftFromGroup, draftNotice, hasChanges, isSamePlan, newDay, publishBody, rebaseDraft, saveDraft, type ClientDraft, type DraftDay, type Known } from "./clientPlanDraft";
import { useCoachApi, type ClientPlans } from "./coachApi";
import { NoticeBody } from "./NoticeBody";
import { CardTitle, message, Note } from "./parts";
import { useClientSets } from "./useClientSets";

/** One day row (72) and the gap (10). */
const DAY_ROW_HEIGHT = 82;

interface Props {
  clientId: string;
  clientName: string;
  coachId: string;
  initial: ClientDraft;
  /** Everything the trainee can use. */
  exercises: ExerciseRow[];
  activePlanKey: string | null;
  /** The plans the trainee has when the editor opens. */
  planKeys: string[];
  /** Reads the trainee's plans again, with what they can use now. */
  reload: () => Promise<ClientPlans & { known: Known }>;
  onClose: () => void;
}

/** The coach's editor (ADR 074, PWA ClientPlanEditor): changes gather in a draft and go to the trainee together. */
export function ClientPlanEditor({ clientId, clientName, coachId, initial, exercises, activePlanKey, planKeys, reload, onClose }: Props) {
  const c = useTheme().theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const api = useCoachApi();
  const sets = useClientSets(clientId, exercises);
  const [draft, setDraft] = useState(initial);
  const [hadBefore] = useState(planKeys);
  const [dayKey, setDayKey] = useState<string | null>(null);
  /** Picking an exercise of the day, or an alternative of one. */
  const [picking, setPicking] = useState<{ dayKey: string; alternativeFor?: string } | null>(null);
  /** One window whose content changes: iOS cannot open one while another fades out. */
  const [dialog, setDialog] = useState<"menu" | "summary" | "conflict" | "gone" | "discard" | null>(null);
  /** The last one, also while the window fades out after closing. */
  const [shownDialog, setShownDialog] = useState(dialog);
  if (dialog && dialog !== shownDialog) setShownDialog(dialog);
  const [menuKey, setMenuKey] = useState<string | null>(null);
  const [activate, setActivate] = useState(false);
  /** Asked at the start: once the trainee deletes the plan, the server no longer says it was the active one. */
  const [wasActive] = useState(initial.planKey !== null && initial.planKey === activePlanKey);
  /** The phone keeps the draft; false = leaving would lose it. */
  const kept = useRef(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState(false);
  const sent = useRef(false);
  const known: Known = useMemo(() => new Map(exercises.map((e) => [e.id, e.name])), [exercises]);
  const foreign = useMemo(() => ({ userId: clientId, exercises }), [clientId, exercises]);
  const changed = hasChanges(draft);

  /** Sent or given up: the draft goes and the editor closes. */
  const finish = () => {
    sent.current = true;
    discardDraft(coachId, clientId, draft.key);
    onClose();
  };
  /** The server may have saved a send whose answer never came; sending again would make a second version and message. */
  const savedBefore = async (toSend: ClientDraft, e: unknown): Promise<boolean> => {
    const maybe = e instanceof NetworkError || e instanceof TimeoutError || (e instanceof HttpError && [400, 404, 409].includes(e.status));
    if (!maybe) return false;
    try {
      const now = await reload();
      return groupPlanDays(now.plans).some(
        (g) => (toSend.planKey === null ? !hadBefore.includes(g.key) : g.key === toSend.planKey) && isSamePlan(toSend, g, now.known) && (!activate || g.key === now.activePlanKey),
      );
    } catch {
      return false;
    }
  };
  /** The reason and the choice are on the plan's view. */
  const toPlan = () => {
    setPicking(null);
    setDayKey(null);
  };
  const send = async (toSend: ClientDraft): Promise<boolean> => {
    const problem = draftError(toSend, known);
    setError(problem);
    if (problem) {
      setDialog(null);
      toPlan();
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
      toPlan();
      const status = e instanceof HttpError ? e.status : 0;
      // 409: the trainee changed the plan; 404: they deleted it.
      const question = status === 409 ? "conflict" : status === 404 ? "gone" : null;
      setDialog(question);
      if (!question) setError(message(e));
      return false;
    } finally {
      setBusy(false);
    }
  };

  // The draft is kept on the phone from the first change on.
  useEffect(() => {
    if (sent.current) return;
    if (!changed) return discardDraft(coachId, clientId, draft.key);
    const stored = saveDraft(coachId, clientId, draft);
    if (!stored && kept.current) showToast("Telefon nie zapisał szkicu. Wyślij zmiany przed wyjściem.");
    kept.current = stored;
  }, [draft, changed, coachId, clientId]);

  /** Runs `go` once nothing would be lost; after a send the editor has closed itself. */
  const leave = async (go: (sentNow: boolean) => void) => {
    if (busy) return;
    if (!changed || sent.current) return go(false);
    const answer = await confirmLeaveDraft(kept.current);
    if (answer === "leave") {
      if (!kept.current) discardDraft(coachId, clientId, draft.key); // an older, partial draft must not come back
      go(false);
    } else if (answer === "send") {
      if (await send(draft)) go(true);
      else showToast(kept.current ? "Nie wysłano. Szkic czeka na tym telefonie." : "Nie wysłano. Zmiany są tylko na tym ekranie.");
    }
  };
  const back = () => {
    if (picking) setPicking(null);
    else if (dayKey) setDayKey(null);
    else void leave((sentNow) => !sentNow && onClose());
  };
  // Back (button, swipe) goes one view up; a tab or the menu leaves the whole panel, after the same question.
  usePreventRemove(!left, ({ data: { action }, repeat }) => {
    if (action.type === "GO_BACK" || action.type === "POP") return back();
    void leave(() => {
      setLeft(true);
      repeat();
    });
  });

  const resolve = async (keepMine: boolean, discard = false) => {
    setBusy(true);
    try {
      const fresh = await reload();
      const now = groupPlanDays(fresh.plans).find((g) => g.key === draft.planKey) ?? null;
      if (keepMine) {
        const mine = rebaseDraft(draft, now, fresh.known);
        setDraft(mine);
        if (now) await send(mine);
        else {
          // The trainee deleted the plan: it goes as a new one, active again if it was.
          setActivate(wasActive);
          setDialog("summary");
        }
      } else if (now) {
        setDraft(draftFromGroup(now, fresh.known));
        setError(null);
        setDialog(null);
      } else if (discard) finish();
      else setDialog("gone"); // deleted since the question: the draft is the only copy left
    } catch (e) {
      setDialog(null);
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };

  const setDays = (update: (days: DraftDay[]) => DraftDay[]) => {
    setError(null);
    setDraft((d) => ({ ...d, days: update(d.days) }));
  };
  const setDay = (key: string, update: (day: DraftDay) => DraftDay) => setDays((days) => days.map((d) => (d.key === key ? update(d) : d)));
  const setItems = (key: string, update: (items: PlanExerciseItem[]) => PlanExerciseItem[]) => setDay(key, (d) => ({ ...d, items: update(d.items) }));
  const moveDay = (from: number, to: number) => {
    if (to < 0 || to >= draft.days.length) return;
    setDays((days) => {
      const next = [...days];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });
  };
  const addDay = () => {
    const d = newDay();
    setDays((days) => [...days, d]);
    setDayKey(d.key);
  };
  const pick = (exerciseId: string) => {
    const exercise = exercises.find((e) => e.id === exerciseId);
    if (exercise && picking) {
      const { alternativeFor } = picking;
      if (alternativeFor) setItems(picking.dayKey, (items) => addAlternative(items, alternativeFor, exercise));
      else setDay(picking.dayKey, (d) => appendExercise(d, exercise));
    }
    setPicking(null);
  };

  const items = (day: DraftDay) => (
    <>
      <PlanItemsEditor
        sets={sets.rows}
        items={day.items}
        onChange={(change) => setItems(day.key, change)}
        exercises={exercises}
        onAdd={() => setPicking({ dayKey: day.key })}
        onAddAlternative={(alternativeFor) => setPicking({ dayKey: day.key, alternativeFor })}
      />
      {day.items.length > 0 ? sets.note : null}
      {sets.window}
    </>
  );
  const day = draft.days.find((d) => d.key === dayKey);
  const menuDay = draft.days.find((d) => d.key === menuKey);
  const count = draftChanges(draft).days.length;
  const closeDialog = () => !busy && setDialog(null);

  const pickingDay = picking && draft.days.find((d) => d.key === picking.dayKey);
  const target = pickingDay?.items.find((i) => i.exerciseId === picking?.alternativeFor);
  const excluded = target ? [target.exerciseId, ...(target.alternatives ?? []).map((a) => a.id)] : (pickingDay?.items.map((i) => i.exerciseId) ?? []);

  return (
    <View style={styles.flex}>
      <KeyboardAwareScrollView
        key={day ? "day" : "plan"}
        bottomOffset={120}
        accessibilityElementsHidden={!!picking}
        importantForAccessibility={picking ? "no-hide-descendants" : "auto"}
        contentContainerStyle={[styles.content, { paddingTop: insets.top + 24, paddingBottom: clearance }]}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        {day ? (
          <>
            <ScreenHeader title="Dzień planu" onBack={back} />
            <FormField label="Nazwa dnia">
              <TextField testID="client-day-name" value={day.name} maxLength={40} placeholder="np. Trening A, Nogi" onChangeText={(name) => setDay(day.key, (d) => ({ ...d, name }))} />
            </FormField>
            {items(day)}
            <Button testID="client-day-done" size="lg" fullWidth onPress={() => setDayKey(null)} style={styles.send}>
              Gotowe
            </Button>
          </>
        ) : (
          <>
            <ScreenHeader title={draft.planKey ? "Edytuj plan" : "Nowy plan"} label={clientName} onBack={back} />
            {draft.note ? (
              <View style={styles.note}>
                <Note tone="textSub">{draft.note}</Note>
              </View>
            ) : null}
            <FormField label="Nazwa planu">
              <TextField
                testID="client-plan-name"
                value={draft.name}
                maxLength={draft.oneDay ? 100 : 60}
                onChangeText={(name) => {
                  setError(null);
                  setDraft((d) => ({ ...d, name }));
                }}
              />
            </FormField>
            {draft.oneDay ? (
              items(draft.days[0]!)
            ) : (
              <>
                <Text accessibilityRole="header" style={[styles.sectionLabel, { color: c.textMuted }]}>
                  Dni
                </Text>
                <ReorderList
                  items={draft.days}
                  keyOf={(d) => d.key}
                  rowHeight={DAY_ROW_HEIGHT}
                  onMove={moveDay}
                  renderRow={(d, index, handle) => (
                    <View
                      testID={`client-day-row-${d.key}`}
                      accessible={false}
                      style={[styles.dayRow, { backgroundColor: c.surface, borderColor: c.borderMed }]}
                    >
                      {handle(
                        <View
                          accessible
                          accessibilityLabel="Przeciągnij aby zmienić kolejność"
                          accessibilityActions={[
                            { name: "decrement", label: "Przesuń wyżej" },
                            { name: "increment", label: "Przesuń niżej" },
                          ]}
                          onAccessibilityAction={(e) => moveDay(index, index + (e.nativeEvent.actionName === "decrement" ? -1 : 1))}
                          style={styles.grip}
                        >
                          <Icon name="grip" color={c.textMuted} />
                        </View>,
                      )}
                      <View style={styles.flex}>
                        <CardTitle>{d.name.trim() || "Dzień bez nazwy"}</CardTitle>
                        <Text numberOfLines={1} style={[styles.meta, { color: c.textMuted }]}>{`${exerciseCountLabel(d.items.length)}${d.optional ? " · Dodatkowy" : ""}`}</Text>
                      </View>
                      <Button testID={`client-day-edit-${d.key}`} variant="secondary" size="sm" onPress={() => setDayKey(d.key)}>
                        Edytuj
                      </Button>
                      <IconButton
                        label="Więcej"
                        size={44}
                        testID={`client-day-more-${d.key}`}
                        onPress={() => {
                          setMenuKey(d.key);
                          setDialog("menu");
                        }}
                      >
                        <Text style={[styles.dots, { color: c.textSub }]}>⋯</Text>
                      </IconButton>
                    </View>
                  )}
                />
                <Button testID="client-add-day" variant="secondary" fullWidth onPress={addDay}>
                  + Dodaj dzień
                </Button>
              </>
            )}

            <View style={styles.send}>
              {error ? <Note tone="error">{error}</Note> : null}
              <Button
                testID="client-send"
                size="lg"
                fullWidth
                disabled={!changed}
                loading={busy}
                loadingText="Wysyłanie…"
                onPress={() => {
                  const fix = draftError(draft, known);
                  setError(fix);
                  if (!fix) setDialog("summary");
                }}
              >
                {`Wyślij podopiecznemu${draft.planKey !== null && count > 0 ? ` · ${count} ${plural(count, "zmieniony dzień", "zmienione dni", "zmienionych dni")}` : ""}`}
              </Button>
              {changed && draft.planKey !== null ? (
                <Button testID="client-discard" variant="ghost" fullWidth disabled={busy} onPress={() => setDialog("discard")}>
                  Odrzuć zmiany
                </Button>
              ) : null}
            </View>
          </>
        )}
      </KeyboardAwareScrollView>

      {picking ? (
        <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
          <ExerciseList
            mode="select"
            foreign={foreign}
            excludeIds={new Set(excluded)}
            familyOf={picking.alternativeFor}
            onSelect={pick}
            header={
              <View style={[styles.pickerHeader, { paddingTop: insets.top + 24 }]}>
                <ScreenHeader title={target ? `Alternatywa dla: ${target.name}` : "Wybierz ćwiczenie"} onBack={back} />
              </View>
            }
          />
        </View>
      ) : null}

      {/* After "Wyślij i wyjdź" no window covers the editor, and a change made now would be in neither the send nor the draft. */}
      {busy && !dialog ? (
        <View testID="client-sending" accessibilityViewIsModal style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
          <LoadingBlock text="Wysyłanie…" />
        </View>
      ) : null}

      <Modal
        isOpen={dialog !== null}
        onClose={closeDialog}
        maxWidth="sm"
        title={shownDialog === "menu" ? menuDay?.name.trim() || "Dzień" : shownDialog === "summary" ? "Podsumowanie" : shownDialog === "conflict" ? "Plan się zmienił" : shownDialog === "gone" ? "Plan usunięty" : "Odrzuć zmiany"}
        subtitle={shownDialog === "summary" ? "Tak zobaczy to podopieczny" : undefined}
      >
        {shownDialog === "menu" ? (
          <View style={styles.buttons}>
            <Button
              testID="client-day-optional"
              variant="secondary"
              fullWidth
              onPress={() => {
                setDay(menuKey!, (d) => ({ ...d, optional: !d.optional }));
                setDialog(null);
              }}
            >
              {menuDay?.optional ? "Oznacz jako zwykły" : "Oznacz jako dodatkowy"}
            </Button>
            <Button
              testID="client-day-delete"
              variant="danger"
              fullWidth
              onPress={() => {
                setDays((days) => days.filter((d) => d.key !== menuKey));
                setDialog(null);
              }}
            >
              Usuń dzień
            </Button>
          </View>
        ) : shownDialog === "summary" ? (
          <>
            <ScrollView style={styles.shrink}>
              <NoticeBody text={draftNotice(draft, activate)} />
            </ScrollView>
            <View style={[styles.buttons, styles.below]}>
              {draft.planKey === null || draft.planKey !== activePlanKey ? <Switch testID="client-activate" checked={activate} onChange={setActivate} label="Ustaw jako aktywny" /> : null}
              <Button testID="client-send-confirm" fullWidth loading={busy} loadingText="Wysyłanie…" onPress={() => void send(draft)}>
                Wyślij
              </Button>
            </View>
          </>
        ) : shownDialog === "conflict" ? (
          <>
            <Note tone="textSub">{`Plan zmienił się w trakcie edycji. ${clientName} ma go już w innej postaci niż ta, na której powstały Twoje zmiany.`}</Note>
            <View style={[styles.buttons, styles.below]}>
              <Button testID="client-conflict-load" fullWidth disabled={busy} onPress={() => void resolve(false)}>
                Wczytaj aktualny plan
              </Button>
              <Button testID="client-conflict-replace" variant="secondary" fullWidth disabled={busy} onPress={() => void resolve(true)}>
                Zastąp moją wersją
              </Button>
            </View>
          </>
        ) : shownDialog === "gone" ? (
          <>
            <Note tone="textSub">{`${clientName} nie ma już tego planu. Twoje zmiany są w szkicu.`}</Note>
            <View style={[styles.buttons, styles.below]}>
              <Button testID="client-gone-new" fullWidth disabled={busy} onPress={() => void resolve(true)}>
                Wyślij jako nowy plan
              </Button>
              <Button testID="client-gone-delete" variant="danger" fullWidth disabled={busy} onPress={finish}>
                Usuń szkic
              </Button>
            </View>
          </>
        ) : shownDialog === "discard" ? (
          <>
            <Note tone="textSub">Szkic zniknie, a plan wróci do tego, co ma teraz podopieczny.</Note>
            <View style={[styles.buttons, styles.below]}>
              <Button testID="confirm-yes" variant="danger" fullWidth disabled={busy} onPress={() => void resolve(false, true)}>
                Odrzuć zmiany
              </Button>
              <Button testID="confirm-no" variant="secondary" fullWidth onPress={closeDialog}>
                Anuluj
              </Button>
            </View>
          </>
        ) : null}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  content: { paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
  note: { marginBottom: 12 },
  sectionLabel: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18, letterSpacing: 1, textTransform: "uppercase", marginBottom: 8 },
  dayRow: { height: DAY_ROW_HEIGHT - 10, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1.5 },
  grip: { width: 28, height: 44, alignItems: "center", justifyContent: "center" },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  dots: { fontFamily: fonts.dmSans[700], fontSize: 20, lineHeight: 24 },
  send: { gap: 10, marginTop: 24 },
  pickerHeader: { paddingHorizontal: 20 },
  buttons: { gap: 10 },
  below: { marginTop: 20 },
});
