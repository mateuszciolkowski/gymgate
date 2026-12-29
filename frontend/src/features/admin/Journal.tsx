import { useEffect, useState } from "react";
import { Button, EmptyState, SearchField } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { FilterPill } from "@/features/exercises";
import { useKeptState } from "@/hooks/useKeptState";
import { activityText, CLIENT_NAMES } from "./activityText";
import { adminApi, type Activity, type ActivityFilter, type AdminLogEntry } from "./adminApi";
import { Failed } from "./Failed";

const SEARCH_DELAY = 300;
const muted = { color: "var(--gg-text-muted)" } as const;
const text = { color: "var(--gg-text)" } as const;
const time = (iso: string) => new Date(iso).toLocaleString("pl-PL", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

const KINDS = [["visit", "Wejścia i logowania"], ["workout", "Treningi"], ["plan", "Plany"], ["exercise", "Ćwiczenia"], ["gym", "Siłownie"], ["account", "Konto i ustawienia"], ["other", "Trener i uwagi"]] as const;
const CLIENTS = [["PWA", "Przeglądarka"], ["APP", "Aplikacja"]] as const;
const DAYS = [[1, "Dzisiaj"], [7, "7 dni"], [30, "30 dni"]] as const;

interface Filter {
  q: string;
  kind: ActivityFilter["kind"] | null;
  client: ActivityFilter["client"] | null;
  days: number | null;
}
const NO_FILTER: Filter = { q: "", kind: null, client: null, days: null };

/** `days` counts today: 1 = since this midnight. */
const since = (days: number): string => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  return start.toISOString();
};

const requestOf = ({ q, kind, client, days }: Filter): ActivityFilter => ({ ...(q.trim() && { q: q.trim() }), ...(kind && { kind }), ...(client && { client }), ...(days && { from: since(days) }) });

/** One row of choices; a second tap on the chosen one takes it off. */
function Choice<T extends string | number>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2 mt-2.5">
      {options.map(([key, name]) => (
        <FilterPill key={key} active={value === key} pressed={value === key} onClick={() => onChange(value === key ? null : key)}>{name}</FilterPill>
      ))}
    </div>
  );
}

/** What people do in both clients (#637, ADR 140), the newest first. */
function People() {
  const [filter, setFilter] = useKeptState<Filter>("admin.activity", NO_FILTER);
  const [list, setList] = useState<{ entries: Activity[]; next: string | null } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const change = (part: Partial<Filter>) => setFilter((f) => ({ ...f, ...part }));

  useEffect(() => {
    // An answer to an older filter must not replace a newer one.
    let current = true;
    const id = setTimeout(() => {
      adminApi.activity(requestOf(filter)).then(
        (fresh) => {
          if (!current) return;
          setList(fresh);
          setBusy(false);
          setError("");
        },
        (e) => current && setError(message(e)),
      );
    }, filter.q ? SEARCH_DELAY : 0);
    return () => {
      current = false;
      clearTimeout(id);
    };
  }, [filter, attempt]);

  const older = async () => {
    if (!list?.next) return;
    const from = list;
    setBusy(true);
    try {
      const more = await adminApi.activity({ ...requestOf(filter), after: list.next });
      // The filter may have changed meanwhile.
      setList((now) => (now === from ? { entries: [...from.entries, ...more.entries], next: more.next } : now));
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  };

  const filtered = filter.q.trim() || filter.kind || filter.client || filter.days;
  return (
    <>
      <SearchField value={filter.q} onChange={(q) => change({ q })} placeholder="Imię, nazwisko lub e-mail" />
      <Choice label="Co" options={KINDS} value={filter.kind ?? null} onChange={(kind) => change({ kind })} />
      <Choice label="Gdzie" options={CLIENTS} value={filter.client ?? null} onChange={(client) => change({ client })} />
      <Choice label="Kiedy" options={DAYS} value={filter.days} onChange={(days) => change({ days })} />
      <div className="mt-4 flex flex-col gap-3">
        {error ? (
          <Failed error={error} onRetry={() => { setError(""); setAttempt((n) => n + 1); }} />
        ) : !list ? (
          <p className="text-[14px]" style={muted}>Wczytywanie…</p>
        ) : list.entries.length === 0 ? (
          <EmptyState title="Nic tu nie ma" description={filtered ? "Zmień albo wyłącz filtry." : "Zobaczysz tu logowania i wszystko, co ludzie zmieniają, z ostatnich 90 dni."} />
        ) : (
          <>
            <ul className="gg-card gg-look-card list-none m-0 px-4 py-1" aria-label="Aktywność">
              {list.entries.map((e, i) => (
                <li key={e.id} className="py-3 text-[13px]" style={i ? { borderTop: "1px solid var(--gg-border)" } : undefined}>
                  <button type="button" aria-label={`Pokaż tylko: ${e.userName}`} onClick={() => change({ q: e.userName })} className="block p-0 border-0 bg-transparent text-left text-[14px] font-bold cursor-pointer" style={text}>{e.userName}</button>
                  <span className="block mt-0.5 break-words" style={{ color: "var(--gg-text-sub)" }}>{activityText(e)}</span>
                  <span className="block mt-0.5" style={muted}>{time(e.at)} · {CLIENT_NAMES[e.client]}</span>
                </li>
              ))}
            </ul>
            {list.next && <Button variant="secondary" fullWidth disabled={busy} onClick={() => void older()}>Pokaż starsze</Button>}
          </>
        )}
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

/** What admins did in the panel (ADR 107). */
function AdminLog() {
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

const VIEWS = [["people", "Użytkownicy"], ["admins", "Administratorzy"]] as const;

export function Journal() {
  const [view, setView] = useKeptState<(typeof VIEWS)[number][0]>("admin.journal", "people");
  return (
    <>
      <div role="group" aria-label="Czyj dziennik" className="flex gap-2 mb-4">
        {VIEWS.map(([key, name]) => (
          <FilterPill key={key} active={view === key} pressed={view === key} onClick={() => setView(key)}>{name}</FilterPill>
        ))}
      </div>
      {view === "people" ? <People /> : <AdminLog />}
    </>
  );
}
