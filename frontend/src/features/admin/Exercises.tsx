import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Button, ConfirmModal, EmptyState, ScreenHeader, SearchField } from "@/components/ui";
import { API_BASE } from "@/config/api";
import { useData } from "@/contexts/data";
import { message } from "@/features/coach/coachText";
import { EditExerciseScreen, ExerciseRow, FilterPill } from "@/features/exercises";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useViewScroll } from "@/hooks/useViewScroll";
import { useAdminPlace } from "@/utils/adminPlace";
import { exerciseMatchesQuery } from "@/utils/exerciseSearch";
import { shrinkPhoto } from "@/utils/gymPhoto";
import { resolvePhotoUrl } from "@/utils/photoCache";
import { workoutsWord } from "@/utils/plural";
import { showToast } from "@/utils/toast";
import { adminApi, type AdminExercise, type PhotoStage } from "./adminApi";
import { Failed } from "./Failed";
import { MergeExercise } from "./MergeExercise";
import { Row } from "./Row";

const FILTERS = [["users", "Prywatne"], ["shared", "Globalne"], ["noPhoto", "Bez zdjęcia"]] as const;
export type ExerciseFilter = (typeof FILTERS)[number][0] | null;
const STAGES = [["START", "Pozycja startowa"], ["END", "Pozycja końcowa"]] as const;
const muted = { color: "var(--gg-text-muted)" } as const;
const text = { color: "var(--gg-text)" } as const;

const about = (e: AdminExercise) => `${e.author ? `Autor: ${e.author.name}` : "Globalne"} · ${e.workoutCount} ${workoutsWord(e.workoutCount)}`;
const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase("pl") === b.trim().toLocaleLowerCase("pl");

function Photo({ exercise, stage, label, busy, onChange }: { exercise: AdminExercise; stage: PhotoStage; label: string; busy: boolean; onChange: (work: () => Promise<AdminExercise>, done: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const photo = exercise.photos?.find((p) => p.photoStage === stage);
  return (
    <section aria-label={label} className="gg-card gg-look-card p-3 flex flex-col gap-2.5 min-w-0">
      <h3 className="m-0 text-[13px] font-bold" style={text}>{label}</h3>
      {photo ? (
        <img src={resolvePhotoUrl(photo.photoUrl, API_BASE)} crossOrigin="anonymous" alt={`${exercise.name}, ${label.toLowerCase()}`} className="block w-full aspect-square object-contain rounded-xl" style={{ background: "#fff" }} />
      ) : (
        <p className="m-0 aspect-square rounded-xl flex items-center justify-center text-[13px]" style={{ ...muted, background: "var(--gg-surface2)" }}>Brak zdjęcia</p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={`Plik: ${label.toLowerCase()}`}
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // the same file can be chosen again
          if (file) onChange(async () => adminApi.savePhoto(exercise.id, stage, await shrinkPhoto(file)), "Zapisano zdjęcie");
        }}
      />
      <Button variant="secondary" fullWidth disabled={busy} onClick={() => input.current?.click()}>{photo ? "Zmień" : "Dodaj"}</Button>
      {photo && <Button variant="ghost" fullWidth disabled={busy} onClick={() => onChange(() => adminApi.deletePhoto(exercise.id, stage), "Usunięto zdjęcie")}>Usuń</Button>}
    </section>
  );
}

interface DetailProps {
  exercise: AdminExercise;
  /** A shared exercise with the same name exists. */
  isDouble: boolean;
  all: AdminExercise[];
  requestLeave: (action: () => void) => void;
  onChange: (exercise: AdminExercise) => void;
  /** The exercise is gone, `into` stays. */
  onMerged: (into: AdminExercise) => void;
  onBack: () => void;
}

function ExerciseDetail({ exercise, isDouble, all, requestLeave, onChange, onMerged, onBack }: DetailProps) {
  const [editing, setEditing] = useState(false);
  const [merging, setMerging] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stopEditing = () => requestLeave(() => setEditing(false));
  useBackLayer(editing, stopEditing, "inner");
  useBackLayer(merging, () => setMerging(false), "inner");
  useViewScroll(`admin-exercise-${exercise.id}`, editing ? 1 : merging ? 2 : 0);

  useAdminPlace({ name: exercise.name, editing: editing || merging, doing: merging ? "Scalasz" : undefined, forAll: !exercise.author });

  const run = async (work: () => Promise<AdminExercise>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      onChange(await work());
      showToast(done);
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  };

  if (editing) {
    return <EditExerciseScreen exercise={exercise} onBack={stopEditing} onUpdate={async (id, data) => {
      onChange(await adminApi.updateExercise(id, data));
      showToast("Zapisano ćwiczenie");
    }} />;
  }
  if (merging) return <MergeExercise double={exercise} all={all} about={about} onMerged={onMerged} onBack={() => setMerging(false)} />;
  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title={exercise.name} onBack={onBack} />
      <p className="m-0 -mt-2 mb-4 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>{about(exercise)}</p>
      <div className="flex flex-col gap-3">
        <Row label="Edytuj ćwiczenie" desc="Nazwa, partie, sprzęt i opis" onClick={() => setEditing(true)} />
        <Row label="Scal z innym ćwiczeniem" desc="Gdy to samo ćwiczenie jest już pod inną nazwą" onClick={() => setMerging(true)} />
        <div className="grid grid-cols-2 gap-3">
          {STAGES.map(([stage, label]) => <Photo key={stage} exercise={exercise} stage={stage} label={label} busy={busy} onChange={(work, done) => void run(work, done)} />)}
        </div>
        {error && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
        {exercise.author ? (
          <>
            <Button size="lg" fullWidth disabled={busy} onClick={() => setSharing(true)}>Zrób ćwiczenie globalnym</Button>
            {isDouble && <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>Globalne ćwiczenie o tej nazwie już jest. Zamiast robić drugie, scal je.</p>}
          </>
        ) : (
          <p className="m-0 text-[13px]" style={muted}>To ćwiczenie jest globalne: każdą zmianę zobaczą wszyscy.</p>
        )}
      </div>
      <ConfirmModal
        title="Zrobić ćwiczenie globalnym?"
        message={sharing && exercise.author ? `„${exercise.name}” zobaczą wszyscy, razem z opisem i zdjęciami, bez imienia autora. ${exercise.author.name} zachowa treningi, rekordy i plany z tym ćwiczeniem, ale nie zmieni go już ani nie usunie. Tego nie da się cofnąć.` : null}
        confirmLabel="Zrób globalnym"
        confirmVariant="primary"
        onClose={() => setSharing(false)}
        onConfirm={() => { setSharing(false); void run(() => adminApi.shareExercise(exercise.id), "Ćwiczenie jest globalne"); }}
      />
    </div>
  );
}

interface Props {
  frame: (list: ReactNode) => ReactNode;
  /** "+ Nowe ćwiczenie" for everybody. */
  onAdd: () => void;
  query: string;
  setQuery: (q: string) => void;
  filter: ExerciseFilter;
  setFilter: (filter: ExerciseFilter) => void;
  openId: string | null;
  onOpen: (id: string | null) => void;
  requestLeave: (action: () => void) => void;
}

/** "Ćwiczenia": everybody's and shared ones (ADR 122). `frame` puts the panel's header and tabs around the list. */
export function Exercises({ query, setQuery, filter, setFilter, openId, onOpen, requestLeave, frame, onAdd }: Props) {
  const { syncNow } = useData();
  const [list, setList] = useState<AdminExercise[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    adminApi.exercises().then(setList, (e) => setError(message(e)));
  }, [attempt]);

  const found = useMemo(
    () =>
      (list ?? []).filter(
        (e) =>
          (!filter || (filter === "users" ? e.author : filter === "shared" ? !e.author : !e.photos?.length)) &&
          (!query.trim() || exerciseMatchesQuery(e, query) || (e.author?.name.toLocaleLowerCase("pl").includes(query.trim().toLocaleLowerCase("pl")) ?? false)),
      ),
    [list, filter, query],
  );
  const open = list?.find((e) => e.id === openId);
  if (open) {
    return (
      <ExerciseDetail
        key={open.id}
        exercise={open}
        isDouble={!!open.author && list!.some((e) => !e.author && sameName(e.name, open.name))}
        all={list!}
        requestLeave={requestLeave}
        onChange={(changed) => {
          setList((all) => all!.map((e) => (e.id === changed.id ? changed : e)));
          // The admin's own app shows the change without waiting for the next sync.
          void syncNow();
        }}
        onMerged={(into) => {
          setList((all) => all!.filter((e) => e.id !== open.id).map((e) => (e.id === into.id ? into : e)));
          onOpen(into.id);
          showToast("Ćwiczenia scalone");
          void syncNow();
        }}
        onBack={() => onOpen(null)}
      />
    );
  }
  return frame(
    <>
      <Button variant="secondary" fullWidth className="mb-3" onClick={onAdd}>+ Nowe ćwiczenie dla wszystkich</Button>
      <SearchField value={query} onChange={setQuery} placeholder="Ćwiczenie lub autor" />
      <div className="flex gap-2 flex-wrap my-3">
        {FILTERS.map(([key, label]) => <FilterPill key={key} active={filter === key} pressed={filter === key} onClick={() => setFilter(filter === key ? null : key)}>{label}</FilterPill>)}
      </div>
      {error ? (
        <Failed error={error} onRetry={() => { setError(""); setAttempt((n) => n + 1); }} />
      ) : !list ? (
        <p className="text-[14px]" style={muted}>Wczytywanie…</p>
      ) : found.length === 0 ? (
        <EmptyState title="Nie ma takich ćwiczeń" description="Zmień filtr albo wpisz coś innego." />
      ) : (
        <div className="gg-card gg-look-card overflow-hidden">
          {found.map((e, i) => <ExerciseRow key={e.id} exercise={e} divided={i > 0} note={about(e)} onSelect={onOpen} />)}
        </div>
      )}
    </>,
  );
}
