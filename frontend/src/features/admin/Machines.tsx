import { useEffect, useState } from "react";
import { Button, EmptyState, FormField, Modal, SearchField, TextField } from "@/components/ui";
import { useData } from "@/contexts/data";
import { message } from "@/features/coach/coachText";
import { MachineThumb } from "@/features/machines/MachineThumb";
import { useKeptState } from "@/hooks/useKeptState";
import { photoSrc } from "@/utils/gymPhoto";
import { gymAddress } from "@/utils/gymSearch";
import { isShared, stationName } from "@/utils/myMachines";
import { plural } from "@/utils/plural";
import { showToast } from "@/utils/toast";
import { adminApi, type OfferedMachine, type SharedMachine } from "./adminApi";
import { Failed } from "./Failed";

type Entry = SharedMachine | OfferedMachine;
const isReady = (m: Entry): m is SharedMachine => "users" in m;
const people = (n: number) => `${n} ${plural(n, "osoba", "osoby", "osób")}`;
const muted = { color: "var(--gg-text-muted)" } as const;
const sub = { color: "var(--gg-text-sub)" } as const;

function MachineForm({ machine: m, use, onDone, onClose }: { machine: Entry; use: string; onDone: () => void; onClose: () => void }) {
  const ready = isReady(m);
  const [name, setName] = useState(m.name);
  const [photo, setPhoto] = useState(m.thumb);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    if (m.thumb) adminApi.machinePhoto(m.id, ready).then((image) => alive && image && setPhoto(image), () => {});
    return () => {
      alive = false;
    };
  }, [m.id, m.thumb, ready]);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      showToast(done);
      onDone();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };
  const failed = error && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>;
  if (removing)
    return (
      <Modal isOpen onClose={onClose} onBack={() => setRemoving(false)} title="Usunąć ze wspólnej listy?" subtitle={m.name} maxWidth="sm">
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[14px]" style={sub}>Nikt więcej jej nie wybierze, a to zdjęcie zniknie wszystkim, którzy ją mają. Nazwy i wyniki im zostają.</p>
          {failed}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth disabled={busy} onClick={() => setRemoving(false)}>Zostaw</Button>
            <Button variant="danger" fullWidth loading={busy} onClick={() => void run(() => adminApi.removeMachine(m.id), "Usunięto ze wspólnej listy")}>Usuń</Button>
          </div>
        </div>
      </Modal>
    );
  return (
    <Modal isOpen onClose={onClose} title={ready ? "Maszyna na wspólnej liście" : "Dodać do wspólnej listy?"} subtitle={m.gym.name} maxWidth="sm">
      <form
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void (ready ? run(() => adminApi.renameMachine(m.id, name.trim()), "Zapisano") : run(() => adminApi.shareMachine(m.id, name.trim()), "Maszyna jest na wspólnej liście"));
        }}
      >
        {photo ? (
          <img src={photoSrc(photo)} alt={`Zdjęcie: ${m.name}`} className="block w-full rounded-2xl object-contain" style={{ maxHeight: 300, background: "var(--gg-surface2)" }} />
        ) : (
          <p className="m-0 text-[14px]" style={sub}>Ta maszyna nie ma zdjęcia, więc trudniej będzie ją rozpoznać.</p>
        )}
        <p className="m-0 text-[14px]" style={sub}>
          {`${use}. `}
          {ready ? `Osoby, które ją mają: ${m.users}.` : `Zobaczą ją wszyscy na tej siłowni, bez informacji, kto ją dodał.${photo ? " Sprawdź, czy na zdjęciu nie ma ludzi." : ""}`}
        </p>
        <FormField label="Nazwa na wspólnej liście"><TextField value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></FormField>
        {failed}
        <Button type="submit" fullWidth loading={busy} disabled={!name.trim() || (ready && name.trim() === m.name)}>{ready ? "Zapisz nazwę" : "Dodaj do wspólnej listy"}</Button>
        {ready && <Button type="button" variant="ghost" fullWidth disabled={busy} onClick={() => setRemoving(true)}>Usuń ze wspólnej listy</Button>}
      </form>
    </Modal>
  );
}

/** "Maszyny" (ADR 167): what people added, to make some available to everybody, and what is available already. */
export function Machines() {
  const { exercises } = useData();
  const [lists, setLists] = useState<{ shared: SharedMachine[]; offered: OfferedMachine[] } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useKeptState("admin.machines", "");
  const [open, setOpen] = useState<Entry | null>(null);
  useEffect(() => {
    adminApi.machines().then(setLists, (e) => setError(message(e)));
  }, [attempt]);
  const again = () => {
    setError("");
    setAttempt((n) => n + 1);
  };
  const purposeOf = (m: Entry) => {
    if (isShared(m.station)) return stationName(m.station);
    return m.station ? (exercises.find((e) => `ex:${e.id}` === m.station)?.name ?? "Do prywatnego ćwiczenia") : "Do wybranych ćwiczeń";
  };
  if (error) return <Failed error={error} onRetry={again} />;
  if (!lists) return <p className="text-[14px]" style={muted}>Wczytywanie…</p>;
  if (lists.shared.length + lists.offered.length === 0) return <EmptyState title="Nie ma jeszcze maszyn" description="Zobaczysz tu te, które użytkownicy nazwą lub sfotografują na wspólnych siłowniach." />;
  const words = query.toLocaleLowerCase("pl").split(/\s+/).filter(Boolean);
  const found = (m: Entry) => words.every((w) => `${m.name} ${m.gym.name} ${gymAddress(m.gym)} ${purposeOf(m)}`.toLocaleLowerCase("pl").includes(w));
  const section = (title: string, list: Entry[], empty: string) => (
    <section>
      <h2 className="font-barlow font-bold text-[18px] leading-tight m-0 mt-4 mb-2" style={{ color: "var(--gg-text)" }}>{title}</h2>
      {list.length === 0 && <p className="m-0 text-[14px]" style={sub}>{words.length ? "Nic nie pasuje do wyszukiwania." : empty}</p>}
      <div className="flex flex-col gap-2.5">
        {list.map((m) => (
          <button key={m.id} type="button" data-testid={`admin-machine-${m.id}`} onClick={() => setOpen(m)} className="gg-card gg-look-card w-full flex items-center gap-3 text-left cursor-pointer" style={{ padding: "12px 14px" }}>
            <MachineThumb thumb={m.thumb} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold break-words" style={{ color: "var(--gg-text)" }}>{m.name}</span>
              <span className="block text-[13px] break-words" style={sub}>{m.gym.name}</span>
              <span className="block text-[13px]" style={muted}>{purposeOf(m)}{isReady(m) ? ` · ${people(m.users)}` : m.thumb ? "" : " · bez zdjęcia"}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
  return (
    <>
      <SearchField value={query} onChange={setQuery} placeholder="Maszyna lub siłownia" />
      {section("Do sprawdzenia", lists.offered.filter(found), "Wszystko sprawdzone.")}
      {section("Na wspólnej liście", lists.shared.filter(found), "Jeszcze żadnej. Dodaj pierwszą z listy powyżej.")}
      {open && (
        <MachineForm
          key={open.id}
          machine={open}
          use={purposeOf(open)}
          onClose={() => setOpen(null)}
          onDone={() => {
            setOpen(null);
            again();
          }}
        />
      )}
    </>
  );
}
