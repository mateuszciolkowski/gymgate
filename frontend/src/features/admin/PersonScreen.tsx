import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState, ScreenHeader } from "@/components/ui";
import { ClientProgress } from "@/features/coach/ClientProgress";
import { message } from "@/features/coach/coachText";
import { groupPlanDays } from "@/utils/planDays";
import { plural } from "@/utils/plural";
import { adminApi, type AdminPerson, type AdminUser } from "./adminApi";
import { Tabs } from "./Tabs";

const TABS = [["plans", "Plany"], ["progress", "Postępy"]] as const;
const muted = { color: "var(--gg-text-muted)" } as const;
const text = { color: "var(--gg-text)" } as const;

function Plans({ data }: { data: AdminPerson }) {
  const groups = groupPlanDays(data.plans).sort((a, b) => Number(b.key === data.activePlanKey) - Number(a.key === data.activePlanKey));
  if (groups.length === 0) return <EmptyState title="Ta osoba nie ma własnego planu" />;
  return (
    <div className="flex flex-col gap-2.5">
      {groups.map((g) => (
        <details key={g.key} className="gg-card gg-look-plan" style={{ padding: "14px 16px" }}>
          <summary className="cursor-pointer text-[13px]" style={muted}>
            <span className="font-barlow font-bold text-[17px]" style={text}>{g.name}</span>
            <span className="block mt-0.5">
              {g.key === data.activePlanKey && <strong style={{ color: "var(--gg-a2)" }}>Aktywny · </strong>}
              {g.days.length} {plural(g.days.length, "dzień", "dni", "dni")}
            </span>
          </summary>
          {g.days.map((d) => (
            <div key={d.id} className="mt-3">
              {g.days.length > 1 && <h3 className="m-0 text-[13px] font-bold" style={text}>{d.dayName || d.name}</h3>}
              <ol className="list-decimal m-0 mt-1 pl-5 text-[13px] flex flex-col gap-1" style={{ color: "var(--gg-text-sub)" }}>
                {d.items.map((i) => <li key={i.id}>{i.exercise.name}</li>)}
              </ol>
            </div>
          ))}
        </details>
      ))}
    </div>
  );
}

/** One person, read only. Opening it leaves an entry in the log, so it loads once, not on every tab change. */
export function PersonScreen({ person, onBack }: { person: AdminUser; onBack: () => void }) {
  const [tab, setTab] = useState<"plans" | "progress">("plans");
  const [data, setData] = useState<AdminPerson | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => adminApi.person(person.userId).then(setData, (e) => setError(message(e))), [person.userId]);
  useEffect(() => {
    void load();
  }, [load]);
  const workouts = data?.workouts;
  const loaded = useCallback(async () => workouts ?? [], [workouts]);

  const top = (
    <>
      <p className="m-0 -mt-2 mb-4 text-[13px] break-all" style={muted}>{person.email}</p>
      <Tabs label="Widok osoby" options={TABS} value={tab} onChange={setTab} />
    </>
  );
  if (data && tab === "progress") return <ClientProgress client={person} load={loaded} tabs={top} onBack={onBack} />;
  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto">
      <ScreenHeader title={`${person.firstName} ${person.lastName}`} onBack={onBack} />
      {top}
      {data ? (
        <Plans data={data} />
      ) : error ? (
        <div role="alert">
          <EmptyState title={error} />
          <Button variant="secondary" fullWidth onClick={() => { setError(""); void load(); }}>Spróbuj ponownie</Button>
        </div>
      ) : (
        <p className="text-[14px]" style={muted}>Wczytywanie…</p>
      )}
    </div>
  );
}
