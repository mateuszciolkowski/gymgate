import { useEffect, useState, type ReactNode } from "react";
import { EmptyState, ScreenHeader, SearchField } from "@/components/ui";
import { useKeptState } from "@/hooks/useKeptState";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useViewScroll } from "@/hooks/useViewScroll";
import { message } from "@/features/coach/coachText";
import type { WorkoutPlan } from "@/types";
import type { PlanGroup } from "@/utils/planDays";
import { showToast } from "@/utils/toast";
import { workoutsWord } from "@/utils/plural";
import { ClientScreen } from "@/features/coach/ClientScreen";
import { adminApi, personApi, type AdminLogEntry, type AdminUser } from "./adminApi";
import { Exercises, type ExerciseFilter } from "./Exercises";
import { Failed } from "./Failed";
import { PersonAccount } from "./PersonAccount";
import { ReadyPlans } from "./ReadyPlans";
import { Shared } from "./Shared";
import { Tabs } from "./Tabs";

const TABS = [["people", "Osoby"], ["exercises", "Ćwiczenia"], ["shared", "Gotowe"], ["log", "Dziennik"]] as const;
const SEARCH_DELAY = 300;
const muted = { color: "var(--gg-text-muted)" } as const;
const text = { color: "var(--gg-text)" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });
const time = (iso: string) => new Date(iso).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const activity = (u: AdminUser) =>
  u.lastWorkoutAt ? `${u.workoutCount} ${workoutsWord(u.workoutCount)}, ostatni ${day(u.lastWorkoutAt)}` : "Jeszcze bez treningu";

function People({ query, setQuery, onOpen }: { query: string; setQuery: (q: string) => void; onOpen: (user: AdminUser) => void }) {
  const [list, setList] = useState<{ users: AdminUser[]; more: boolean } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    // An answer to an older query must not replace a newer one.
    let current = true;
    const id = setTimeout(() => {
      adminApi.users(query.trim()).then(
        (fresh) => {
          if (!current) return;
          setList(fresh);
          setError("");
        },
        (e) => current && setError(message(e)),
      );
    }, query ? SEARCH_DELAY : 0);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [query, attempt]);

  return (
    <>
      <SearchField value={query} onChange={setQuery} placeholder="Imię, nazwisko lub e-mail" />
      <div className="flex flex-col gap-2.5 mt-4">
        {error ? (
          <Failed error={error} onRetry={() => { setError(""); setAttempt((n) => n + 1); }} />
        ) : !list ? (
          <p className="text-[14px]" style={muted}>Wczytywanie…</p>
        ) : list.users.length === 0 ? (
          <EmptyState title="Nie ma takiej osoby" description="Sprawdź pisownię albo wpisz e-mail." />
        ) : (
          list.users.map((u) => (
            <button key={u.userId} type="button" onClick={() => onOpen(u)} className="gg-card gg-look-card w-full text-left cursor-pointer" style={{ padding: "14px 16px" }}>
              <span className="block font-barlow font-bold text-[17px] truncate" style={text}>{u.firstName} {u.lastName}</span>
              <span className="block text-[13px] truncate" style={muted}>{u.email}</span>
              <span className="block text-[13px] mt-1" style={{ color: "var(--gg-text-sub)" }}>{activity(u)}</span>
              {u.deletionRequestedAt && <span className="block text-[13px] mt-1 font-bold" style={{ color: "var(--gg-error)" }}>Konto zablokowane</span>}
            </button>
          ))
        )}
        {!error && list?.more && <p className="m-0 text-[13px]" style={muted}>To nie wszyscy. Wpisz imię albo e-mail, żeby znaleźć resztę.</p>}
      </div>
    </>
  );
}

const ACTIONS: Record<string, string> = {
  OPENED: "Podgląd konta",
  PLAN_CREATED: "Nowy plan",
  PLAN_UPDATED: "Zmieniony plan",
  PLAN_ACTIVATED: "Aktywny plan",
  PLAN_DELETED: "Usunięty plan",
  VIEWED: "Aplikacja oczami tej osoby",
  ACCOUNT_RENAMED: "Zmienione imię i nazwisko",
  ACCOUNT_EMAIL_LINK: "Link do zmiany e-maila",
  ACCOUNT_PASSWORD_LINK: "Link do nowego hasła",
  ACCOUNT_LOGGED_OUT: "Wylogowanie wszędzie",
  ACCOUNT_DELETION_REQUESTED: "Zablokowane konto",
  ACCOUNT_DELETION_CANCELLED: "Przywrócone konto",
  ACCOUNT_DELETED: "Usunięte konto na zawsze",
  EXERCISE_UPDATED: "Zmienione ćwiczenie",
  EXERCISE_PHOTO: "Zdjęcie ćwiczenia",
  EXERCISE_SHARED: "Ćwiczenie zmienione na globalne",
  EXERCISE_MERGED: "Scalone ćwiczenia",
};

function Log() {
  const [entries, setEntries] = useState<AdminLogEntry[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    adminApi.log().then(setEntries, (e) => setError(message(e)));
  }, [attempt]);

  if (error) return <Failed error={error} onRetry={() => { setError(""); setAttempt((n) => n + 1); }} />;
  if (!entries) return <p className="text-[14px]" style={muted}>Wczytywanie…</p>;
  if (entries.length === 0) return <EmptyState title="Dziennik jest pusty" description="Zobaczysz tu, kto i kiedy otworzył czyjeś konto albo coś zmienił." />;
  return (
    <ul className="gg-card gg-look-card list-none m-0 px-4 py-1">
      {entries.map((e, i) => (
        <li key={e.id} className="py-3 text-[13px]" style={i ? { borderTop: "1px solid var(--gg-border)" } : undefined}>
          <span className="block text-[14px] font-bold" style={text}>{e.subjectName ?? "Usunięte konto"}</span>
          <span className="block mt-0.5 break-words" style={{ color: "var(--gg-text-sub)" }}>{ACTIONS[e.action] ?? e.action}{(e.planName ?? e.exerciseName) && `: ${e.planName ?? e.exerciseName}`}</span>
          <span className="block mt-0.5" style={muted}>{time(e.createdAt)} · {e.adminName ?? "usunięte konto"}</span>
        </li>
      ))}
    </ul>
  );
}

/** "Panel admina" (ADR 107), find a person, look at their workouts and change their plans (ADR 108) and account, and look after what everybody sees (ADR 110), exercises included (ADR 122). PWA only. */
interface Props {
  requestLeave: (action: () => void) => void;
  onBack: () => void;
  /** Opens a ready plan's editor; its way back leads here. */
  onEditPlan: (plan: PlanGroup<WorkoutPlan>) => void;
  /** The person to open at once, after "Zobacz jak ta osoba". */
  openPersonId?: string | null;
  onPersonOpened?: () => void;
}

export function AdminPanel({ requestLeave, onBack, onEditPlan, openPersonId, onPersonOpened }: Props) {
  const [tab, setTab] = useKeptState<(typeof TABS)[number][0]>("admin.tab", "people");
  const [query, setQuery] = useKeptState("admin.people", "");
  const [person, setPerson] = useState<AdminUser | null>(null);
  // Kept, so a plan's editor comes back to the list.
  const [plansOpen, setPlansOpen] = useKeptState("admin.plansOpen", false);
  const [returned, setReturned] = useState(false);
  const [exerciseQuery, setExerciseQuery] = useKeptState("admin.exercises", "");
  const [exerciseFilter, setExerciseFilter] = useKeptState<ExerciseFilter>("admin.exerciseFilter", "users");
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  useEffect(() => {
    if (!openPersonId) return;
    adminApi.user(openPersonId).then(
      (user) => {
        setReturned(true);
        setPerson(user);
      },
      (e) => showToast(message(e)),
    ).finally(onPersonOpened);
    // Once per return from the view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openPersonId]);
  const close = () => {
    setReturned(false);
    setPerson(null);
    setExerciseId(null);
  };
  useBackLayer(person !== null || exerciseId !== null, close, "inner");
  const closePlans = () => setPlansOpen(false);
  useBackLayer(plansOpen && !person, closePlans, "inner");
  useViewScroll(person ? `admin-${person.userId}` : exerciseId ? `admin-${exerciseId}` : plansOpen ? "admin-plans" : "admin", person || exerciseId || plansOpen ? 1 : 0);

  if (person) {
    const { userId, firstName, lastName, email } = person;
    return (
      <ClientScreen
        client={{ userId, firstName, lastName }}
        api={personApi}
        role="admin"
        initialView={returned ? "account" : undefined}
        intro={<p className="m-0 -mt-2 mb-4 text-[13px] break-all" style={muted}>{email}</p>}
        account={<PersonAccount person={person} onChange={setPerson} />}
        requestLeave={requestLeave}
        onBack={close}
      />
    );
  }
  if (plansOpen) return <ReadyPlans onEditPlan={onEditPlan} onBack={closePlans} />;
  const frame = (content: ReactNode) => (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title="Panel admina" onBack={onBack} />
      <Tabs label="Widok panelu" options={TABS} value={tab} onChange={setTab} />
      {content}
    </div>
  );
  if (tab === "exercises") {
    return (
      <Exercises
        query={exerciseQuery}
        setQuery={setExerciseQuery}
        filter={exerciseFilter}
        setFilter={setExerciseFilter}
        openId={exerciseId}
        onOpen={setExerciseId}
        requestLeave={requestLeave}
        frame={frame}
      />
    );
  }
  return frame(tab === "people" ? <People query={query} setQuery={setQuery} onOpen={setPerson} /> : tab === "shared" ? <Shared onOpenPlans={() => setPlansOpen(true)} /> : <Log />);
}
