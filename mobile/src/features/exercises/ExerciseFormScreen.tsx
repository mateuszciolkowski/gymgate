import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  addItem,
  createExercise,
  deleteExercise,
  exerciseDeleteImpact,
  getExercise,
  getProfile,
  updateExercise,
} from "@/db/repositories";
import type { Db } from "@/db/types";
import { exerciseMuscles, exercisePrimaryMuscles, toLegacy } from "@/domain/muscles";
import { resolvePrimary } from "@/domain/primaryMuscles";
import { ValidationError } from "@/domain/validation";
import { addAlternativeToDraft, appendToDraft } from "@/features/plans/draftStore";
import { useAction, useDb, useDbQuery } from "@/providers";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, ConfirmModal, FormField, Icon, IconButton, showToast, Switch, TextField, useBarClearance } from "@/ui";
import { ExerciseMusclesFields } from "./ExerciseMusclesFields";

interface Props {
  /** Edit mode: the exercise to edit. */
  editId?: string;
  /** Create mode, opened from the workout picker: the new exercise is also added to this workout. */
  workoutId?: string;
  /** Create mode, opened from the plan form picker: the new exercise is also added to that plan draft. */
  planKey?: string;
  /** With `planKey`: the new exercise becomes an alternative of this plan exercise (#295). */
  alternativeFor?: string;
}

/** PWA confirm text plus what the cascade takes with it (D-10). */
export function deleteMessage(name: string, impact: { workouts: number; plans: number }): string {
  const base = `Czy na pewno chcesz usunąć ćwiczenie "${name}"?`;
  if (impact.workouts + impact.plans === 0) return base;
  return `${base}\n\nZniknie też z historii: treningi: ${impact.workouts}, plany: ${impact.plans}.`;
}

/** PWA AddExerciseScreen / EditExerciseScreen in one form; editing also deletes (the list has no bin). */
export function ExerciseFormScreen({ editId, workoutId, planKey, alternativeFor }: Props) {
  const { theme } = useTheme();
  const c = theme.colors;
  const insets = useSafeAreaInsets();
  const clearance = useBarClearance();
  const router = useRouter();
  const act = useAction();
  const editing = editId !== undefined;
  const existing = useDbQuery(
    useCallback((db: Db) => (editId ? getExercise(db, editId) : null), [editId]),
  );
  const isAdmin = useDbQuery(useCallback((db: Db) => getProfile(db)?.isAdmin ?? false, []));

  const [name, setName] = useState(existing?.name ?? "");
  const [muscles, setMuscles] = useState<string[]>(() => (existing ? exerciseMuscles(existing) : []));
  const [primary, setPrimary] = useState<string[]>(() => (existing ? exercisePrimaryMuscles(existing) : []));
  const [equipment, setEquipment] = useState<string | null>(existing?.equipment ?? null);
  const [description, setDescription] = useState(existing?.description ?? "");
  const [isGlobal, setIsGlobal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { db } = useDb();

  const back = () => (router.canGoBack() ? router.back() : router.replace("/exercises"));
  if (editing && !existing) return null;

  const remove = () => {
    setConfirmDelete(false);
    try {
      act((ctx) => deleteExercise(ctx, editId!));
      router.dismissTo("/exercises");
    } catch {
      showToast("Błąd podczas usuwania ćwiczenia");
    }
  };

  const primaryNow = resolvePrimary(muscles, primary);
  const setRole = (m: string, main: boolean) =>
    setPrimary(main ? [...primaryNow, m] : primaryNow.filter((x) => x !== m));

  const submit = () => {
    Keyboard.dismiss();
    // Servers before ADR 029 read only the legacy groups, so both are sent.
    const fields = {
      muscles,
      primaryMuscles: primaryNow,
      muscleGroups: toLegacy(muscles),
      primaryMuscleGroups: toLegacy(primaryNow),
      equipment,
    };
    if (editing) {
      if (!name.trim() || muscles.length === 0)
        return setError("Wypełnij nazwę i wybierz przynajmniej jedną grupę mięśniową");
    } else {
      if (!name.trim()) return setError("Nazwa ćwiczenia jest wymagana");
      if (muscles.length === 0) return setError("Wybierz przynajmniej jedną grupę mięśniową");
    }
    setBusy(true);
    setError(null);
    try {
      if (editing) {
        // D-23: an emptied description clears the field (the PWA cannot).
        act((ctx) =>
          updateExercise(ctx, editId, {
            name,
            ...fields,
            description: description.trim() || null,
          }),
        );
      } else {
        const created = act((ctx) =>
          createExercise(ctx, {
            name,
            ...fields,
            description: description.trim() || undefined,
            isGlobal: isAdmin ? isGlobal : undefined,
          }),
        );
        if (workoutId) act((ctx) => addItem(ctx, workoutId, created.id));
        if (planKey && alternativeFor) addAlternativeToDraft(planKey, alternativeFor, created);
        else if (planKey) appendToDraft(planKey, created);
      }
      back();
    } catch (e) {
      setBusy(false);
      setError(
        e instanceof ValidationError
          ? e.message
          : editing
            ? "Błąd aktualizacji ćwiczenia"
            : "Błąd podczas dodawania ćwiczenia",
      );
    }
  };

  return (
    <KeyboardAwareScrollView
      bottomOffset={120} // keeps the submit button under the focused field in view
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 20, paddingBottom: clearance },
      ]}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <IconButton label="Wróć" size={38} testID="exercise-form-back" onPress={back}>
          <Icon name="chevronLeft" size={18} strokeWidth={2} color={c.text} />
        </IconButton>
        <View style={styles.flex}>
          <Text accessibilityRole="header" style={[styles.title, { color: c.text }]}>
            {editing ? "Edytuj ćwiczenie" : "Nowe ćwiczenie"}
          </Text>
          <Text style={[styles.subtitle, { color: c.textMuted }]}>
            {editing ? existing?.name : "Dodaj ćwiczenie do swojej bazy"}
          </Text>
        </View>
      </View>

      <FormField label="Nazwa ćwiczenia">
        <TextField
          testID="exercise-name"
          value={name}
          onChangeText={setName}
          placeholder="np. Wyciskanie sztangi"
          autoCorrect={false}
          editable={!busy}
          style={styles.field}
        />
      </FormField>

      <ExerciseMusclesFields
        muscles={muscles}
        primary={primaryNow}
        equipment={equipment}
        disabled={busy}
        onMuscles={setMuscles}
        onRole={setRole}
        onEquipment={setEquipment}
      />

      <FormField label="Opis" optional>
        <TextField
          testID="exercise-description"
          value={description}
          onChangeText={setDescription}
          placeholder="Dodaj opis ćwiczenia..."
          autoCorrect={false}
          editable={!busy}
          multiline
          textAlignVertical="top"
          style={[styles.field, styles.textarea]}
        />
      </FormField>

      {isAdmin && !editing ? (
        <View style={styles.switch}>
          <Switch
            checked={isGlobal}
            onChange={setIsGlobal}
            disabled={busy}
            variant="admin"
            badge="ADMIN"
            label="Globalne ćwiczenie"
            description="Widoczne dla wszystkich użytkowników aplikacji"
            icon={<Icon name="globe" color={isGlobal ? c.a2 : c.textMuted} />}
          />
        </View>
      ) : null}

      {error ? (
        <View style={[styles.error, { borderColor: "rgba(239,68,68,0.25)" }]}>
          <Text testID="exercise-error" style={[styles.errorText, { color: c.error }]}>
            {error}
          </Text>
        </View>
      ) : null}

      <Button
        testID="exercise-submit"
        size="lg"
        fullWidth
        loading={busy}
        loadingText={editing ? "Zapisywanie..." : "Dodawanie..."}
        onPress={submit}
        style={styles.submit}
      >
        {editing ? "Zapisz zmiany" : "Dodaj ćwiczenie"}
      </Button>
      {editing ? (
        <Button testID="exercise-delete" variant="danger" fullWidth disabled={busy} onPress={() => setConfirmDelete(true)} style={styles.delete}>
          Usuń ćwiczenie
        </Button>
      ) : null}
      <ConfirmModal
        title="Usunąć ćwiczenie?"
        message={confirmDelete && existing ? deleteMessage(existing.name, exerciseDeleteImpact(db, existing.id)) : null}
        confirmLabel="Usuń"
        onConfirm={remove}
        onClose={() => setConfirmDelete(false)}
      />
    </KeyboardAwareScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, width: "100%", maxWidth: 672, alignSelf: "center" },
  header: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 24 },
  flex: { flex: 1 },
  title: { fontFamily: pwaBarlow[900], fontSize: 28, lineHeight: 28, letterSpacing: -0.56 },
  subtitle: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 2 },
  field: { borderWidth: 1.5, fontSize: 14 },
  textarea: { minHeight: 94 },
  switch: { marginBottom: 16 },
  delete: { marginTop: 8 },
  error: {
    borderRadius: 12,
    borderWidth: 1.5,
    backgroundColor: "rgba(239,68,68,0.08)",
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 16,
  },
  errorText: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19.5 },
  submit: { marginTop: 8 },
});
