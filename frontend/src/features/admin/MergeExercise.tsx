import { useMemo, useState } from "react";
import { ConfirmModal, EmptyState, ScreenHeader, SearchField } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { ExerciseRow } from "@/features/exercises";
import { exerciseMatchesQuery } from "@/utils/exerciseSearch";
import { plansWord, workoutsWord } from "@/utils/plural";
import { adminApi, type AdminExercise } from "./adminApi";
import { mergeTargets } from "./mergeTargets";

interface Props {
  double: AdminExercise;
  all: AdminExercise[];
  about: (exercise: AdminExercise) => string;
  onMerged: (into: AdminExercise) => void;
  onBack: () => void;
}

/** "Scal z innym ćwiczeniem" (ADR 123): pick the right one, read what will happen, confirm. */
export function MergeExercise({ double, all, about, onMerged, onBack }: Props) {
  const [query, setQuery] = useState("");
  const [into, setInto] = useState<AdminExercise | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const targets = useMemo(() => mergeTargets(double, all), [double, all]);
  const found = query.trim() ? targets.filter((e) => exerciseMatchesQuery(e, query)) : targets;
  const plans = double.planCount ?? 0;
  const moved = [double.workoutCount > 0 && `${double.workoutCount} ${workoutsWord(double.workoutCount)}`, plans > 0 && `${plans} ${plansWord(plans)}`].filter(Boolean).join(" i ");

  const merge = async (target: AdminExercise) => {
    setInto(null);
    setBusy(true);
    setError(null);
    try {
      onMerged(await adminApi.mergeExercise(double.id, target.id));
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };

  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title="Które zostaje?" onBack={onBack} />
      <p className="m-0 -mt-2 mb-4 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Wybierz właściwe ćwiczenie. „{double.name}” zniknie, a jego historia przejdzie na wybrane.</p>
      <SearchField value={query} onChange={setQuery} placeholder="Szukaj ćwiczenia" />
      {error && <p role="alert" className="mt-3 mb-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
      <div className="mt-3" aria-busy={busy}>
        {busy ? (
          <p role="status" className="text-[14px]" style={{ color: "var(--gg-text-muted)" }}>Scalanie…</p>
        ) : found.length === 0 ? (
          <EmptyState title="Nie ma takich ćwiczeń" description="Scalić można z ćwiczeniem globalnym albo z innym ćwiczeniem tej samej osoby." />
        ) : (
          <div className="gg-card gg-look-card overflow-hidden">
            {found.map((e, i) => <ExerciseRow key={e.id} exercise={e} divided={i > 0} note={about(e)} onSelect={() => setInto(e)} />)}
          </div>
        )}
      </div>
      <ConfirmModal
        title="Scalić ćwiczenia?"
        message={into && `Zostanie „${into.name}”, a „${double.name}” zniknie. ${moved ? `Przejdzie na nie: ${moved}, razem z seriami, rekordami i notatkami.` : "Nikt go jeszcze nie używał."} Tego nie da się cofnąć.`}
        confirmLabel="Scal"
        confirmVariant="primary"
        onClose={() => setInto(null)}
        onConfirm={() => into && void merge(into)}
      />
    </div>
  );
}
