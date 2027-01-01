import { useEffect, useMemo, useState } from "react";
import { Button, EmptyState, IconButton, Modal, SearchField } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { FilterPill } from "@/features/exercises";
import { useKeptState } from "@/hooks/useKeptState";
import { settingsLines } from "@/utils/personSettings";
import { sessionsOf, type Session } from "./activitySessions";
import { CLIENT_NAMES } from "./activityText";
import { adminApi, type Activity, type ActivityFilter, type AdminLogEntry } from "./adminApi";
import { Failed } from "./Failed";
import { Reports } from "./Reports";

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

/** One row of the filter window; "all" is the first choice. */
function Choice<T extends string | number>({ label, all, options, value, onChange }: { label: string; all: string; options: readonly (readonly [T, string])[]; value: T | null; onChange: (value: T | null) => void }) {
  return (
    <div role="group" aria-label={label}>
      <h4 className="m-0 mb-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>{label}</h4>
      <div className="flex flex-wrap gap-2">
        <FilterPill active={value === null} pressed={value === null} onClick={() => onChange(null)}>{all}</FilterPill>
        {options.map(([key, name]) => (
          <FilterPill key={key} active={value === key} pressed={value === key} onClick={() => onChange(key)}>{name}</FilterPill>
        ))}
      </div>
    </div>
  );
}

const nameOf = <T,>(options: readonly (readonly [T, string])[], value: T) => options.find(([key]) => key === value)![1];

/** The filter button with its window, as on Historia (ADR 078); what is set stands under the search as chips. */
function Filters({ filter, change }: { filter: Filter; change: (part: Partial<Filter>) => void }) {
  const [open, setOpen] = useState(false);
  const chips = [
    ...(filter.days ? [{ key: "days", label: nameOf(DAYS, filter.days as 1 | 7 | 30) }] : []),
    ...(filter.kind ? [{ key: "kind", label: nameOf(KINDS, filter.kind) }] : []),
    ...(filter.client ? [{ key: "client", label: nameOf(CLIENTS, filter.client) }] : []),
  ];
  return (
    <>
      <div className="flex items-center gap-2">
        <div className="flex-1 min-w-0"><SearchField value={filter.q} onChange={(q) => change({ q })} placeholder="Szukaj osoby" label="Imię, nazwisko lub e-mail" /></div>
        <IconButton label={chips.length ? `Filtruj, ustawione: ${chips.length}` : "Filtruj"} size={48} aria-haspopup="dialog" onClick={() => setOpen(true)} style={chips.length ? { color: "var(--gg-a2)" } : undefined}>
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M7 12h10M10 18h4" /></svg>
        </IconButton>
      </div>
      {chips.length > 0 && (
        <div role="group" aria-label="Ustawione filtry" className="flex flex-wrap gap-2 mt-2.5">
          {chips.map((c) => (
            <button key={c.key} type="button" aria-label={`Usuń filtr: ${c.label}`} onClick={() => change({ [c.key]: null })} className="gg-chip hit-44 min-h-9 pl-3 pr-2.5 rounded-lg text-[13px] font-semibold cursor-pointer flex items-center gap-1.5" style={{ background: "var(--gg-surface)", color: "var(--gg-a2)", border: "1px solid var(--gg-a1)" }}>
              {c.label}
              <svg className="gg-icon shrink-0" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
            </button>
          ))}
        </div>
      )}
      <Modal isOpen={open} onClose={() => setOpen(false)} title="Filtruj dziennik">
        <div className="flex flex-col gap-5">
          <Choice label="Kiedy" all="Ostatnie 90 dni" options={DAYS} value={filter.days} onChange={(days) => change({ days })} />
          <Choice label="Co" all="Wszystko" options={KINDS} value={filter.kind ?? null} onChange={(kind) => change({ kind })} />
          <Choice label="Gdzie" all="Wszędzie" options={CLIENTS} value={filter.client ?? null} onChange={(client) => change({ client })} />
          <div className="flex gap-2.5">
            <Button variant="secondary" size="lg" disabled={chips.length === 0} onClick={() => change({ days: null, kind: null, client: null })}>Wyczyść</Button>
            <Button size="lg" fullWidth onClick={() => setOpen(false)}>Gotowe</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

const hour = (iso: string) => new Date(iso).toLocaleTimeString("pl-PL", { hour: "2-digit", minute: "2-digit" });
const dayTitle = (iso: string): string => {
  const date = new Date(iso);
  const back = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(iso).setHours(0, 0, 0, 0)) / 86_400_000);
  if (back === 0) return "Dzisiaj";
  if (back === 1) return "Wczoraj";
  const text = date.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" });
  return text[0]!.toUpperCase() + text.slice(1);
};

/** One visit of one person: who, when and what in short; a tap shows it step by step. */
function SessionCard({ session: s, onOnly }: { session: Session; onOnly?: () => void }) {
  const [open, setOpen] = useState(false);
  const initials = s.userName.split(" ").map((word) => word[0]).slice(0, 2).join("").toUpperCase();
  const span = hour(s.from) === hour(s.to) ? hour(s.to) : `${hour(s.from)}-${hour(s.to)}`;
  return (
    <li className="gg-card gg-look-card overflow-hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="w-full p-4 flex items-start gap-3 text-left bg-transparent border-0 cursor-pointer" style={text}>
        <span aria-hidden="true" className="shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-[14px] font-bold" style={{ background: "var(--gg-surface3)" }}>{initials}</span>
        <span className="flex-1 min-w-0">
          <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate text-[16px] font-bold">{s.userName}</span>
            <span className="shrink-0 text-[13px] num-tabular" style={muted}>{span}</span>
          </span>
          {s.lines.slice(0, 3).map((line) => (
            <span key={line.title} className="block mt-1 text-[14px] leading-5 break-words" style={{ color: "var(--gg-text-sub)" }}>
              {line.title}
              {line.detail && <span className="block text-[13px] num-tabular" style={muted}>{line.detail}</span>}
            </span>
          ))}
          <span className="block mt-1 text-[13px]" style={muted}>
            {[s.lines.length > 3 && `i ${s.lines.length - 3} więcej`, `Przez ${s.clients.map((c) => CLIENT_NAMES[c]).join(" i ")}`].filter(Boolean).join(" · ")}
          </span>
        </span>
        <svg className={`gg-icon shrink-0 mt-1 transition-transform ${open ? "rotate-180" : ""}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={muted}><polyline points="6 9 12 15 18 9" /></svg>
      </button>
      {open && (
        <div className="px-4 pb-4" style={{ borderTop: "1px solid var(--gg-border)" }}>
          <ol className="list-none m-0 pt-3 p-0 flex flex-col gap-2.5" aria-label="Po kolei">
            {s.steps.map((step) => (
              <li key={step.id} className="flex gap-3 text-[14px] leading-5">
                <span className="shrink-0 w-10 num-tabular" style={muted}>{hour(step.at)}</span>
                <span className="min-w-0 break-words" style={text}>
                  {step.title}
                  {step.detail && <span className="block num-tabular" style={{ color: "var(--gg-text-sub)" }}>{step.detail}</span>}
                </span>
              </li>
            ))}
          </ol>
          {onOnly && <Button variant="secondary" fullWidth className="mt-4" onClick={onOnly}>Pokaż tylko tę osobę</Button>}
        </div>
      )}
    </li>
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

  const days = useMemo(() => {
    const byDay = new Map<string, Session[]>();
    for (const s of sessionsOf(list?.entries ?? [])) byDay.set(dayTitle(s.to), [...(byDay.get(dayTitle(s.to)) ?? []), s]);
    return [...byDay];
  }, [list]);
  const filtered = filter.q.trim() || filter.kind || filter.client || filter.days;
  return (
    <>
      <Filters filter={filter} change={change} />
      <div className="mt-5 flex flex-col gap-5">
        {error ? (
          <Failed error={error} onRetry={() => { setError(""); setAttempt((n) => n + 1); }} />
        ) : !list ? (
          <p className="text-[14px]" style={muted}>Wczytywanie…</p>
        ) : list.entries.length === 0 ? (
          <EmptyState title="Nic tu nie ma" description={filtered ? "Zmień albo wyłącz filtry." : "Zobaczysz tu logowania i wszystko, co ludzie zmieniają, z ostatnich 90 dni."} />
        ) : (
          <>
            {days.map(([title, sessions]) => (
              <section key={title} aria-label={title}>
                <h2 className="gg-section-label m-0 mb-2 px-1 text-[14px] font-semibold" style={{ color: "var(--gg-text-sub)" }}>{title}</h2>
                <ul className="list-none m-0 p-0 flex flex-col gap-2.5">
                  {sessions.map((s) => <SessionCard key={s.id} session={s} onOnly={filter.q === s.userName ? undefined : () => change({ q: s.userName })} />)}
                </ul>
              </section>
            ))}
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
  MACHINE_SHARED: "Maszyna na wspólnej liście",
  SETTINGS_CHANGED: "Zmienione ustawienia",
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
          <span className="block mt-0.5 break-words" style={{ color: "var(--gg-text-sub)" }}>{ACTIONS[e.action] ?? e.action}{(e.planName ?? e.exerciseName ?? e.machineName) && `: ${e.planName ?? e.exerciseName ?? e.machineName}`}</span>
          {settingsLines(e.settings ?? []).map((line) => <span key={line} className="block break-words" style={{ color: "var(--gg-text-sub)" }}>{line}</span>)}
          <span className="block mt-0.5" style={muted}>{time(e.createdAt)} · {e.adminName ?? "usunięte konto"}</span>
        </li>
      ))}
    </ul>
  );
}

const VIEWS = [["people", "Użytkownicy"], ["admins", "Administratorzy"], ["reports", "Zgłoszenia"]] as const;

export function Journal({ requestLeave }: { requestLeave: (action: () => void) => void }) {
  const [view, setView] = useKeptState<(typeof VIEWS)[number][0]>("admin.journal", "people");
  return (
    <>
      <div role="tablist" aria-label="Co pokazać" className="gg-tabs gg-tabs-quiet flex mb-4">
        {VIEWS.map(([key, name]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => requestLeave(() => setView(key))} className="gg-tab flex-1 min-h-9 px-2 text-[13px] font-bold cursor-pointer transition-all">{name}</button>
        ))}
      </div>
      {view === "people" ? <People /> : view === "admins" ? <AdminLog /> : <Reports requestLeave={requestLeave} />}
    </>
  );
}
