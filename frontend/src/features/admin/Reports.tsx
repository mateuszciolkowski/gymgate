import { useEffect, useState } from "react";
import { Button, EmptyState } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { FilterPill } from "@/features/exercises";
import { useKeptState } from "@/hooks/useKeptState";
import { showToast } from "@/utils/toast";
import { adminApi, type FeedbackReport, type ReportStatus } from "./adminApi";
import { Failed } from "./Failed";

const muted = { color: "var(--gg-text-muted)" } as const;
const day = (iso: string) => new Date(iso).toLocaleDateString("pl-PL", { day: "numeric", month: "short", year: "numeric" });

const TYPES: Record<FeedbackReport["type"], string> = { BUG: "Błąd", IDEA: "Pomysł", OTHER: "Inne" };
const CLOSED: Record<Exclude<ReportStatus, "OPEN">, string> = { DONE: "Zrobione", REJECTED: "Odrzucone" };
const VIEWS = [["open", "Do zrobienia"], ["closed", "Zamknięte"]] as const;
type View = (typeof VIEWS)[number][0];

function Report({ report: r, busy, onStatus }: { report: FeedbackReport; busy: boolean; onStatus: (status: ReportStatus) => void }) {
  const source = r.client && `${r.client === "app" ? "Aplikacja" : "Przeglądarka"}${r.appVersion ? ` ${r.appVersion}` : ""}`;
  return (
    <li className="gg-card gg-look-card" style={{ padding: "14px 16px" }} data-testid={`report-${r.number}`}>
      <p className="m-0 text-[13px]" style={muted}>
        <span className="font-bold" style={{ color: r.type === "BUG" ? "var(--gg-error)" : "var(--gg-text-sub)" }}>{TYPES[r.type]}</span>
        {` · ${day(r.createdAt)}`}{r.status !== "OPEN" && ` · ${CLOSED[r.status]}`}
      </p>
      <p className="m-0 mt-1 text-[15px] leading-[22px] whitespace-pre-wrap break-words" style={{ color: "var(--gg-text)" }}>{r.message}</p>
      <p className="m-0 mt-1 text-[13px]" style={muted}>
        {source && `${source} · `}
        <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex items-center min-h-11 underline" style={{ color: "var(--gg-text-sub)" }}>Otwórz na GitHubie</a>
      </p>
      <div className="flex gap-2.5">
        {r.status === "OPEN" ? (
          <>
            <Button variant="secondary" fullWidth disabled={busy} onClick={() => onStatus("DONE")}>Zrobione</Button>
            <Button variant="ghost" fullWidth disabled={busy} onClick={() => onStatus("REJECTED")}>Odrzuć</Button>
          </>
        ) : (
          <Button variant="secondary" fullWidth disabled={busy} onClick={() => onStatus("OPEN")}>Przywróć do zrobienia</Button>
        )}
      </div>
    </li>
  );
}

/** The reports of one view; a changed one leaves the list at once and "Cofnij" puts it back in its place. */
function List({ view }: { view: View }) {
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

  const save = async (number: number, status: ReportStatus): Promise<boolean> => {
    setBusy(number);
    try {
      const saved = await adminApi.setReport(number, status);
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
    if (await save(report.number, status)) showToast(status === "OPEN" ? "Wróciło do zrobienia" : CLOSED[status], { label: "Cofnij", onPress: () => void save(report.number, report.status) });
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
        {shown.map((r) => <Report key={r.number} report={r} busy={busy !== null} onStatus={(status) => void change(r, status)} />)}
      </ul>
      {list.next && <Button variant="secondary" fullWidth className="mt-4" loading={busy === "older"} disabled={busy !== null} onClick={() => void older()}>Pokaż starsze</Button>}
    </>
  );
}

/** "Zgłoszenia" (#692, ADR 176): what people sent with "Zgłoś uwagę" from both clients. */
export function Reports() {
  const [view, setView] = useKeptState<View>("admin.reports", "open");
  return (
    <>
      <div role="group" aria-label="Które zgłoszenia" className="flex gap-2 mb-4">
        {VIEWS.map(([key, name]) => <FilterPill key={key} active={view === key} pressed={view === key} onClick={() => setView(key)}>{name}</FilterPill>)}
      </div>
      <List key={view} view={view} />
    </>
  );
}
