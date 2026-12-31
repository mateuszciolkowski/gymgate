import { useEffect, useRef, useState, type ReactNode } from "react";
import { Button, EmptyState, FilterChip, FormField, Modal, SearchField, TextField } from "@/components/ui";
import { useData } from "@/contexts/data";
import { message } from "@/features/coach/coachText";
import { MachineThumb } from "@/features/machines/MachineThumb";
import { useKeptState } from "@/hooks/useKeptState";
import { photoSrc, photoWithThumb } from "@/utils/gymPhoto";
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

/** Makers met most often in gyms; the ones already used come first. */
const BRANDS = ["Technogym", "Life Fitness", "Hammer Strength", "Matrix", "Panatta", "gym80", "Precor", "Cybex"];

interface FormProps {
  machine: Entry;
  use: string;
  /** Brands used so far. */
  brands: readonly string[];
  /** `undo`: takes back what was just done. */
  onDone: (text: string, undo?: () => Promise<unknown>) => void;
}

/** Photo, name and brand of a machine, and the button that saves them. */
function MachineForm({ machine: m, use, brands, onDone, children }: FormProps & { /** The second button. */ children: (busy: boolean) => ReactNode }) {
  const ready = isReady(m);
  const [name, setName] = useState(m.name);
  const [brand, setBrand] = useState((ready && m.brand) || "");
  const [photo, setPhoto] = useState(m.thumb);
  const [added, setAdded] = useState<{ image: string; thumb: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    let alive = true;
    if (m.thumb) adminApi.machinePhoto(m.id, ready).then((image) => alive && image && setPhoto(image), () => {});
    return () => {
      alive = false;
    };
  }, [m.id, m.thumb, ready]);
  const attempt = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  };
  const all = [...new Set([...brands, ...BRANDS])];
  const typed = brand.trim().toLowerCase();
  const ideas = all.filter((b) => b.toLowerCase().includes(typed) && b.toLowerCase() !== typed).slice(0, 4);
  const save = () =>
    attempt(async () => {
      // One spelling of a brand, or the same machines would not match.
      const data = { name: name.trim(), brand: all.find((b) => b.toLowerCase() === typed) ?? brand.trim() };
      const { id } = await (ready ? adminApi.changeMachine(m.id, data) : adminApi.shareMachine(m.id, data));
      if (added) {
        try {
          await adminApi.saveMachinePhoto(id, added);
        } catch (e) {
          if (ready) throw e;
          onDone("Maszyna jest na wspólnej liście, ale bez nowego zdjęcia. Dodaj je tam jeszcze raz.");
          return;
        }
      }
      if (ready) onDone("Zapisano");
      else onDone("Dodano dla wszystkich", () => adminApi.removeMachine(id));
    });
  const shown = added?.image ?? photo;
  const changed = !ready || !!added || name.trim() !== m.name || brand.trim() !== (m.brand ?? "");
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      {shown ? (
        <img src={photoSrc(shown)} alt={`Zdjęcie: ${m.name}`} className="block w-full rounded-2xl object-contain" style={{ maxHeight: 300, background: "var(--gg-surface2)" }} />
      ) : (
        <p className="m-0 text-[14px]" style={sub}>Ta maszyna nie ma zdjęcia, więc trudniej będzie ją rozpoznać.</p>
      )}
      <input
        ref={input}
        type="file"
        accept="image/*"
        aria-label="Plik ze zdjęciem"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = ""; // the same file can be chosen again
          if (file) void attempt(async () => setAdded(await photoWithThumb(file)));
        }}
      />
      <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={() => input.current?.click()}>{shown ? "Zmień zdjęcie" : "Dodaj zdjęcie"}</Button>
      <p className="m-0 text-[14px]" style={sub}>
        {`${m.gym.name}. ${use}. `}
        {ready ? `Osoby, które ją mają: ${m.users}.` : shown ? "Sprawdź, czy na zdjęciu nie ma ludzi." : ""}
      </p>
      <FormField label="Nazwa"><TextField value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></FormField>
      <div className="flex flex-col gap-2">
        <FormField label="Marka (możesz pominąć)"><TextField value={brand} maxLength={40} placeholder="np. Technogym" onChange={(e) => setBrand(e.target.value)} /></FormField>
        {ideas.length > 0 && <div className="flex flex-wrap gap-1.5">{ideas.map((b) => <FilterChip key={b} quiet label={b} isActive={false} onClick={() => setBrand(b)} />)}</div>}
      </div>
      {error && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
      <Button type="submit" fullWidth loading={busy} disabled={!name.trim() || !changed}>{ready ? "Zapisz" : "Dodaj dla wszystkich"}</Button>
      {children(busy)}
    </form>
  );
}

/** A machine everybody has already: change it, or take it off the list. */
function SharedModal({ onClose, ...form }: FormProps & { onClose: () => void }) {
  const m = form.machine;
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      await adminApi.removeMachine(m.id);
      form.onDone("Usunięto ze wspólnej listy");
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };
  if (removing)
    return (
      <Modal isOpen onClose={onClose} onBack={() => setRemoving(false)} title="Usunąć ze wspólnej listy?" subtitle={m.name} maxWidth="sm">
        <div className="flex flex-col gap-3">
          <p className="m-0 text-[14px]" style={sub}>Nikt więcej jej nie wybierze, a to zdjęcie zniknie wszystkim, którzy ją mają. Nazwy i wyniki im zostają.</p>
          {error && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
          <div className="grid grid-cols-2 gap-2.5">
            <Button variant="secondary" fullWidth disabled={busy} onClick={() => setRemoving(false)}>Zostaw</Button>
            <Button variant="danger" fullWidth loading={busy} onClick={() => void remove()}>Usuń</Button>
          </div>
        </div>
      </Modal>
    );
  return (
    <Modal isOpen onClose={onClose} title="Maszyna na wspólnej liście" maxWidth="sm">
      <MachineForm {...form}>
        {(saving) => <Button type="button" variant="ghost" fullWidth disabled={saving} onClick={() => setRemoving(true)}>Usuń ze wspólnej listy</Button>}
      </MachineForm>
    </Modal>
  );
}

/** "Maszyny" (ADR 167): what people added, to make some available to everybody without opening a window (ADR 168), and what is available already. */
export function Machines() {
  const { exercises } = useData();
  const [lists, setLists] = useState<{ shared: SharedMachine[]; offered: OfferedMachine[] } | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [query, setQuery] = useKeptState("admin.machines", "");
  const [open, setOpen] = useState<SharedMachine | null>(null);
  /** The one being checked, and those put off until the next visit. */
  const [current, setCurrent] = useState<string | null>(null);
  const [skipped, setSkipped] = useState<string[]>([]);
  const checking = useRef<HTMLElement>(null);
  /** The next machine shows its photo first, not the button that was just tapped. */
  const toPhoto = () => checking.current?.scrollIntoView?.({ block: "start" });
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
  const found = (m: Entry) => words.every((w) => `${m.name} ${m.gym.name} ${gymAddress(m.gym)} ${purposeOf(m)} ${isReady(m) ? (m.brand ?? "") : ""}`.toLocaleLowerCase("pl").includes(w));
  // With a photo first: those can be told apart at once.
  const waiting = lists.offered.filter(found).sort((a, b) => Number(!!b.thumb) - Number(!!a.thumb));
  const checked = waiting.find((m) => m.id === current) ?? waiting.find((m) => !skipped.includes(m.id));
  const done: FormProps["onDone"] = (text, undo) => {
    if (!open) toPhoto();
    setOpen(null);
    setCurrent(null);
    showToast(text, undo && { label: "Cofnij", onPress: () => void undo().then(again, (e) => showToast(message(e))) });
    again();
  };
  const brands = [...new Set(lists.shared.flatMap((m) => m.brand ?? []))];
  const section = <T extends Entry>(title: string, list: T[], empty: string, onOpen: (m: T) => void) => (
    (list.length > 0 || !!empty) && <section>
      <h2 className="font-barlow font-bold text-[18px] leading-tight m-0 mt-4 mb-2" style={{ color: "var(--gg-text)" }}>{title}</h2>
      {!!empty && list.length === 0 && <p className="m-0 text-[14px]" style={sub}>{words.length ? "Nic nie pasuje do wyszukiwania." : empty}</p>}
      <div className="flex flex-col gap-2.5">
        {list.map((m) => (
          <button key={m.id} type="button" data-testid={`admin-machine-${m.id}`} onClick={() => onOpen(m)} className="gg-card gg-look-card w-full flex items-center gap-3 text-left cursor-pointer" style={{ padding: "12px 14px" }}>
            <MachineThumb thumb={m.thumb} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold break-words" style={{ color: "var(--gg-text)" }}>{m.name}</span>
              <span className="block text-[13px] break-words" style={sub}>{m.gym.name}</span>
              <span className="block text-[13px]" style={muted}>{purposeOf(m)}{isReady(m) ? `${m.brand ? ` · ${m.brand}` : ""} · ${people(m.users)}` : m.thumb ? "" : " · bez zdjęcia"}</span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
  return (
    <>
      <SearchField value={query} onChange={setQuery} placeholder="Maszyna lub siłownia" />
      {checked && (
        <section ref={checking} className="mt-4 scroll-mt-28">
          <h2 className="font-barlow font-bold text-[18px] leading-tight m-0 mb-2" style={{ color: "var(--gg-text)" }}>{`Do sprawdzenia: ${waiting.length}`}</h2>
          <div className="gg-card gg-look-card" style={{ padding: 14 }} data-testid={`admin-check-${checked.id}`}>
            <MachineForm key={checked.id} machine={checked} use={purposeOf(checked)} brands={brands} onDone={done}>
              {(busy) => (
                <Button
                  type="button"
                  variant="ghost"
                  fullWidth
                  disabled={busy}
                  onClick={() => {
                    setSkipped((ids) => [...ids, checked.id]);
                    setCurrent(null);
                    toPhoto();
                  }}
                >
                  Pomiń teraz
                </Button>
              )}
            </MachineForm>
          </div>
        </section>
      )}
      {section(checked ? "Następne" : "Do sprawdzenia", waiting.filter((m) => m !== checked), checked ? "" : "Wszystko sprawdzone.", (m) => {
        setCurrent(m.id);
        toPhoto();
      })}
      {section("Na wspólnej liście", lists.shared.filter(found), "Jeszcze żadnej. Dodaj pierwszą z listy powyżej.", setOpen)}
      {open && <SharedModal key={open.id} machine={open} use={purposeOf(open)} brands={brands} onClose={() => setOpen(null)} onDone={done} />}
    </>
  );
}
