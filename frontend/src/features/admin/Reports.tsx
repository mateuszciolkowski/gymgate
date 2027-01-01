import { useEffect, useId, useState } from "react";
import { Button, EmptyState } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { FilterPill } from "@/features/exercises";
import { useFormDirty } from "@/hooks/useFormDirty";
import { useKeptState } from "@/hooks/useKeptState";
import { useAdminPlace } from "@/utils/adminPlace";
import { showToast } from "@/utils/toast";
import { adminApi, type FeedbackReport, type ReportStatus } from "./adminApi";
import { Failed } from "./Failed";

const muted = { color: "var(--gg-text-muted)" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });

const TYPES: Record<FeedbackReport["type"], string> = { BUG: "Błąd", IDEA: "Pomysł", OTHER: "Inne" };
const CLOSED: Record<Exclude<ReportStatus, "OPEN">, string> = { DONE: "Zrobione", REJECTED: "Odrzucone" };
const VIEWS = [["open", "Do zrobienia"], ["closed", "Zamknięte"]] as const;
type View = (typeof VIEWS)[number][0];

type Leave = (action: () => void) => void;

/** The text of a report, changed in its card. */
function Editor({ text, onSave, onClose, requestLeave }: { text: string; onSave: (text: string) => Promise<boolean>; onClose: () => void; requestLeave: Leave }) {
  const id = useId();
  const [value, setValue] = useState(text);
  const [saving, setSaving] = useState(false);
  const ready = value.trim().length >= 3;
  const save = async () => {
    if (!ready) return false;
    setSaving(true);
    const saved = await onSave(value.trim());
    setSaving(false);
    return saved;
  };
  const { isDirty, markSaved } = useFormDirty(text, value, save);
  useAdminPlace({ name: "zgłoszenie", editing: true });
  return (
    <form
      className="flex flex-col gap-2 mt-2"
      onSubmit={(e) => {
        e.preventDefault();
        void save().then((saved) => {
          if (!saved) return;
          markSaved();
          onClose();
        });
      }}
    >
      <label htmlFor={id} className="text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>Opis</label>
      <textarea
        id={id}
        autoFocus
        value={value}
        onChange={(e) => setValue(e.target.value)}
        rows={Math.min(14, Math.max(5, text.split("\n").length + Math.ceil(text.length / 40)))}
        maxLength={10000}
        className="gg-input gg-look-input w-full p-3.5 text-[14px] leading-[21px] outline-none"
        style={{ color: "var(--gg-text)", resize: "vertical", fontFamily: "inherit" }}
      />
      <p className="m-0 text-[13px]" style={muted}>Opis jest publiczny na GitHubie. Nie wpisuj danych osób.</p>
      <div className="flex gap-2.5 mt-1">
        <Button type="button" variant="ghost" fullWidth disabled={saving} onClick={() => requestLeave(onClose)}>Anuluj</Button>
        <Button type="submit" fullWidth loading={saving} disabled={!isDirty || !ready}>Zapisz</Button>
      </div>
    </form>
  );
}

interface ReportProps {
  report: FeedbackReport;
  busy: boolean;
  editing: boolean;
  onStatus: (status: ReportStatus) => void;
  onEdit: () => void;
  onText: (text: string) => Promise<boolean>;
  onClose: () => void;
  requestLeave: Leave;
}

function Report({ report: r, busy, editing, onStatus, onEdit, onText, onClose, requestLeave }: ReportProps) {
  const source = r.client && `${r.client === "app" ? "Aplikacja" : "Przeglądarka"}${r.appVersion ? ` ${r.appVersion}` : ""}`;
  return (
    <li className="gg-card gg-look-card" style={{ padding: "14px 16px" }} data-testid={`report-${r.number}`}>
      <p className="m-0 text-[13px]" style={muted}>
        <span className="font-bold" style={{ color: r.type === "BUG" ? "var(--gg-error)" : "var(--gg-text-sub)" }}>{TYPES[r.type]}</span>
        {` · ${day(r.createdAt)}`}{r.status !== "OPEN" && ` · ${CLOSED[r.status]}`}
      </p>
      {editing ? (
        <Editor text={r.message} onSave={onText} onClose={onClose} requestLeave={requestLeave} />
      ) : (
        <>
          <p className="m-0 mt-1 text-[15px] leading-[22px] whitespace-pre-wrap break-words" style={{ color: "var(--gg-text)" }}>{r.message}</p>
          <p className="m-0 mt-1 text-[13px]" style={muted}>
            {source && `${source} · `}
            <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 underline" style={{ color: "var(--gg-text-sub)" }}>Otwórz na GitHubie</a>
          </p>
          <div className="flex gap-2.5">
            {r.status === "OPEN" ? (
              <>
                <Button variant="secondary" fullWidth disabled={busy} onClick={() => onStatus("DONE")}>Zrobione</Button>
                <Button variant="ghost" fullWidth disabled={busy} onClick={onEdit}>Edytuj</Button>
                <Button variant="ghost" fullWidth disabled={busy} onClick={() => onStatus("REJECTED")}>Odrzuć</Button>
              </>
            ) : (
              <Button variant="secondary" fullWidth disabled={busy} onClick={() => onStatus("OPEN")}>Przywróć do zrobienia</Button>
            )}
          </div>
        </>
      )}
    </li>
  );
}

/** The reports of one view; a changed one leaves the list at once and "Cofnij" puts it back in its place. */
function List({ view, requestLeave }: { view: View; requestLeave: Leave }) {
  const [editing, setEditing] = useState<number | null>(null);
  const [list, setList] = useState<{ reports: FeedbackReport[]; next: number | null } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState<number | "older" | null>(null);
  useEffect(() => {
    let current = true;
    adminApi.reports(view, 1).then((fresh) => current && setList(fresh), (e) => current && setError(message(e)));
    return () => {
      current = false;
    };
  }, [view, attempt]);

  const save = async (number: number, change: Parameters<typeof adminApi.changeReport>[1]): Promise<boolean> => {
    setBusy(number);
    try {
      const saved = await adminApi.changeReport(number, change);
      setList((now) => now && { ...now, reports: now.reports.map((r) => (r.number === number ? saved : r)) });
      return true;
    } catch (e) {
      showToast(message(e));
      return false;
    } finally {
      setBusy(null);
    }
  };
  const change = async (report: FeedbackReport, status: ReportStatus) => {
    if (await save(report.number, { status })) showToast(status === "OPEN" ? "Wróciło do zrobienia" : CLOSED[status], { label: "Cofnij", onPress: () => void save(report.number, { status: report.status }) });
  };
  const describe = async (report: FeedbackReport, text: string) => {
    const saved = await save(report.number, { message: text });
    if (saved) showToast("Zapisano", { label: "Cofnij", onPress: () => void save(report.number, { message: report.message }) });
    return saved;
  };
  const older = async () => {
    setBusy("older");
    try {
      const more = await adminApi.reports(view, list!.next!);
      // A report closed meanwhile moves the pages, so one can come twice.
      setList((now) => now && { reports: [...now.reports, ...more.reports.filter((r) => !now.reports.some((n) => n.number === r.number))], next: more.next });
    } catch (e) {
      showToast(message(e));
    }
    setBusy(null);
  };

  if (error) return <Failed error={error} onRetry={() => { setError(""); setAttempt((n) => n + 1); }} />;
  if (!list) return <p className="text-[14px]" style={muted}>Wczytywanie…</p>;
  const shown = list.reports.filter((r) => (r.status === "OPEN") === (view === "open"));
  return (
    <>
      {shown.length === 0 && !list.next && (view === "open"
        ? <EmptyState title="Nic do zrobienia" description="Zobaczysz tu uwagi, które ludzie wyślą z menu." />
        : <EmptyState title="Nic tu jeszcze nie ma" description="Trafią tu zgłoszenia zrobione i odrzucone." />)}
      <ul className="list-none m-0 p-0 flex flex-col gap-2.5">
        {shown.map((r) => (
          <Report
            key={r.number}
            report={r}
            busy={busy !== null}
            editing={editing === r.number}
            onStatus={(status) => void change(r, status)}
            onEdit={() => requestLeave(() => setEditing(r.number))}
            onText={(text) => describe(r, text)}
            onClose={() => setEditing(null)}
            requestLeave={requestLeave}
          />
        ))}
      </ul>
      {list.next && <Button variant="secondary" fullWidth className="mt-4" loading={busy === "older"} disabled={busy !== null} onClick={() => void older()}>Pokaż starsze</Button>}
    </>
  );
}

/** "Zgłoszenia" (#692, ADR 176): what people sent with "Zgłoś uwagę" from both clients. */
export function Reports({ requestLeave }: { requestLeave: Leave }) {
  const [view, setView] = useKeptState<View>("admin.reports", "open");
  return (
    <>
      <div role="group" aria-label="Które zgłoszenia" className="flex gap-2 mb-4">
        {VIEWS.map(([key, name]) => <FilterPill key={key} active={view === key} pressed={view === key} onClick={() => requestLeave(() => setView(key))}>{name}</FilterPill>)}
      </div>
      <List key={view} view={view} requestLeave={requestLeave} />
    </>
  );
}
