import { useEffect, useRef, useState } from "react";
import { Button, Modal, SearchField } from "@/components/ui";
import { exercisesWord } from "@/utils/plural";
import { addGymMachine, deleteGymMachine, keepUnnamed, loadMachinePhoto, saveMachinePhoto, updateGymMachine } from "@/utils/gymMachines";
import { loadGymPhoto, photoSrc, photoWithThumb } from "@/utils/gymPhoto";
import { gymLabel, gymSetText } from "@/utils/gymResults";
import { gymNamesById } from "@/utils/gymSearch";
import { useGyms } from "@/utils/gyms";
import { brandName, exercisesToPick, machineOfChoice, usesOf, usesToSave, type MyMachine, type ReadyMachine, type StationExercise } from "@/utils/myMachines";
import { useStatsUnit } from "@/utils/weightUnitStore";
import { BrandField } from "./BrandField";
import { MachineNameField } from "./MachineNameField";
import { ReadyMachines } from "./ReadyMachines";
import { useReadyMachines } from "./useReadyMachines";
import { useMyMachines } from "./useMyMachines";

const messageOf = (e: unknown) => (e instanceof Error && e.message && !(e instanceof TypeError) ? e.message : "Nie udało się zapisać. Spróbuj ponownie.");
/** How many exercises of an ordinary machine are asked for an older photo (ADR 105). */
const OLD_PHOTOS = 3;

/** One machine (ADR 165): photo, name, what is done on it, and everything that can be changed. */
export function MachineModal({ machine, onClose}: { machine: MyMachine | null; onClose: () => void }) {
  // The key stays when an ordinary machine gets its row, so a photo being saved is not lost.
  return machine && <Machine key={machine.ordinary ? `${machine.gym}|${machine.station}` : machine.key} machine={machine} onClose={onClose} />;
}

/** The same window for a machine picked in the workout. */
export function ChoiceModal({ choice, gymId, exercise, onClose }: { choice: { rowId: string | null; label: string }; gymId: string; exercise: StationExercise; onClose: () => void }) {
  const { machines } = useMyMachines();
  return <MachineModal machine={machineOfChoice(machines, choice, gymId, exercise)} onClose={onClose} />;
}

function Machine({ machine: m, onClose }: { machine: MyMachine; onClose: () => void }) {
  const { rows, exercises } = useMyMachines();
  const unit = useStatsUnit();
  const gyms = useGyms();
  const [step, setStep] = useState<"main" | "ready" | "name" | "uses" | "delete">("main");
  const [name, setName] = useState(m.named ? m.name : "");
  const savedBrand = rows.find((r) => r.id === m.id)?.brand ?? "";
  const [typedBrand, setBrand] = useState<string | null>(null);
  const brand = typedBrand ?? savedBrand;
  const [uses, setUses] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const marked = usesOf(m, rows, exercises);
  const ready = useReadyMachines(m.gym, exercises.filter((e) => marked.includes(e.id)), m.id);
  /** An exercise done on it, to find the same machine at other gyms. */
  const about = exercises.find((e) => marked.includes(e.id));
  // One with a photo is already told apart; a picked one is not asked about again.
  const canPick = !photo && !m.thumb && !rows.find((r) => r.id === m.id)?.sharedId && ready.here.length + ready.chain.length > 0;

  useEffect(() => {
    let alive = true;
    const load = async () => {
      if (m.id && m.thumb) return loadMachinePhoto(m.id);
      if (!m.ordinary) return null;
      // A photo added before ADR 165 belongs to the exercise and the gym.
      for (const e of m.exercises.slice(0, OLD_PHOTOS)) {
        const old = await loadGymPhoto(e.id, m.gym);
        if (old) return old;
      }
      return null;
    };
    // Without a network the small photo stays.
    load().then((image) => alive && setPhoto(image), () => {});
    return () => {
      alive = false;
    };
    // The rows below are new objects after every sync; the photo changes with these only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [m.id, m.thumb, m.gym, m.ordinary]);

  /** The id of the row; an ordinary machine gets its row with the first change. */
  const rowId = async (with_: { name?: string; brand?: string; exerciseIds?: string[] } = {}) =>
    m.id ?? (await addGymMachine({ gymId: m.gym, name: with_.name ?? m.name.slice(0, 40), ordinary: true, station: m.station, ...(with_.brand && { brand: with_.brand }), ...(with_.exerciseIds && { exerciseIds: with_.exerciseIds }) })).id;
  const run = async (change: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await change();
      setStep("main");
    } catch (e) {
      setError(messageOf(e));
    }
    setBusy(false);
  };
  /** The name and the photo of a ready machine; the results and the exercises stay the user's. */
  const pickReady = ({ id: sharedId, name: picked, brand: maker, thumb }: ReadyMachine) =>
    run(async () => {
      setName(picked);
      await (m.id ? updateGymMachine(m.id, { name: picked, brand: maker, sharedId, thumb }) : addGymMachine({ gymId: m.gym, name: picked, ordinary: true, station: m.station, brand: maker, sharedId, thumb }));
    });
  const saveChange = (change: { name?: string; brand?: string; exerciseIds?: string[] }) =>
    run(() => (m.id ? updateGymMachine(m.id, change) : rowId(change)));
  const savePhoto = (file: File) =>
    run(async () => {
      const made = await photoWithThumb(file);
      await saveMachinePhoto(await rowId(), made);
      setPhoto(made.image);
    });

  const shown = photo ?? m.thumb;
  const sub = { color: "var(--gg-text-sub)" };
  const back = () => (setStep("main"), setError(null));
  const title = step === "ready" ? "Która to maszyna?" : step === "name" ? "Nazwa maszyny" : step === "uses" ? "Do czego jej używasz?" : step === "delete" ? (m.ordinary ? "Usunąć nazwę i zdjęcie?" : "Usunąć maszynę?") : m.name;
  const wanted = query.trim().toLowerCase();

  return (
    <Modal isOpen onClose={onClose} title={title} subtitle={step === "main" ? gymLabel(m.gym, gymNamesById(gyms)) : m.name} maxWidth="sm" onBack={step === "main" ? undefined : back}>
      <div className="flex flex-col gap-3" data-testid="machine-modal">
        {step === "main" && (
          <>
            {shown ? (
              <img src={photoSrc(shown)} alt={`Zdjęcie: ${m.name}`} className="block w-full rounded-2xl object-cover" style={{ height: 210 }} />
            ) : (
              <p className="m-0 text-[14px]" style={sub}>Zdjęcie ułatwi Ci znaleźć tę maszynę. Administrator może je dodać do wspólnej listy, więc zrób je bez ludzi w kadrze.</p>
            )}
            <input
              ref={input}
              type="file"
              accept="image/*"
              hidden
              aria-label="Plik ze zdjęciem"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = ""; // the same file can be chosen again
                if (file) void savePhoto(file);
              }}
            />
            {canPick && <Button fullWidth disabled={busy} data-testid="machine-ready" onClick={() => setStep("ready")}>Wybierz z gotowych</Button>}
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant={m.named || canPick ? "secondary" : "primary"} fullWidth disabled={busy} onClick={() => setStep("name")}>{m.named ? "Zmień nazwę" : "Nazwij"}</Button>
              <Button variant="secondary" fullWidth loading={busy} loadingText="Zapisuję" onClick={() => input.current?.click()}>{shown ? "Zmień zdjęcie" : "Dodaj zdjęcie"}</Button>
            </div>
            {m.exercises.length > 0 && (
              <section>
                <h3 className="m-0 mt-2 mb-1 text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>Ostatnie wyniki tutaj</h3>
                <ul className="m-0 p-0 list-none" data-testid="machine-results">
                  {m.exercises.map((e) => (
                    <li key={e.id} className="py-2.5 flex justify-between gap-3 border-t first:border-t-0 text-[14px]" style={{ borderColor: "var(--gg-border)" }}>
                      <span className="min-w-0" style={sub}>{e.name}</span>
                      <span className="shrink-0 font-bold num-tabular" style={{ color: "var(--gg-text)" }}>{e.last ? gymSetText(e.last, unit) : "brak"}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <Button
              variant="secondary"
              fullWidth
              data-testid="machine-uses"
              onClick={() => {
                setUses(marked);
                setQuery("");
                setStep("uses");
              }}
            >
              {`Zmień ćwiczenia (${marked.length})`}
            </Button>
            {m.id && <Button variant="ghost" fullWidth onClick={() => setStep("delete")}>{m.ordinary ? "Usuń nazwę i zdjęcie" : "Usuń maszynę"}</Button>}
          </>
        )}
        {step === "ready" && <ReadyMachines {...ready} gymId={m.gym} disabled={busy} onPick={(r) => void pickReady(r)} />}
        {step === "name" && (
          <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void saveChange({ name, ...(brand.trim() !== savedBrand && { brand: brandName(brand, ready.brands) }) }); }}>
            <MachineNameField autoFocus label="Jak ją nazywasz?" value={name} station={m.station} taken={rows.filter((r) => r.gymId === m.gym && r.id !== m.id).map((r) => r.name)} onChange={setName} testId="machine-name" />
            {about && <BrandField gymId={m.gym} exercise={about} value={brand} onChange={setBrand} used={ready.brands} names={ready.names} disabled={busy} onPick={(r) => void pickReady(r)} />}
            <Button type="submit" loading={busy} disabled={!name.trim() || (m.named && name.trim() === m.name && brand.trim() === savedBrand)}>Zapisz</Button>
          </form>
        )}
        {step === "uses" && (
          <>
            <p className="m-0 text-[14px]" style={sub}>Zaznacz ćwiczenia, które na niej robisz. Przy nich zobaczysz jej nazwę i zdjęcie.</p>
            <SearchField value={query} onChange={setQuery} placeholder="Szukaj ćwiczenia" />
            <div className="flex flex-col overflow-y-auto" style={{ maxHeight: "42dvh" }}>
              {exercisesToPick(m, exercises)
                .filter((e) => e.name.toLowerCase().includes(wanted))
                .map((e) => (
                  <label key={e.id} className="relative min-h-12 flex items-center gap-3 text-[15px] cursor-pointer" style={{ color: "var(--gg-text)" }}>
                    <input
                      type="checkbox"
                      className="peer sr-only"
                      checked={uses.includes(e.id)}
                      onChange={() => setUses((ids) => (ids.includes(e.id) ? ids.filter((id) => id !== e.id) : [...ids, e.id]))}
                    />
                    <span
                      aria-hidden="true"
                      className="w-[22px] h-[22px] shrink-0 rounded-md flex items-center justify-center peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2"
                      style={{ border: `2px solid ${uses.includes(e.id) ? "var(--gg-a1)" : "var(--gg-border-med)"}`, background: uses.includes(e.id) ? "var(--gg-a1)" : "transparent", color: "var(--gg-on-accent)", outlineColor: "var(--gg-a1)" }}
                    >
                      {uses.includes(e.id) && (
                        <svg className="gg-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                      )}
                    </span>
                    {e.name}
                  </label>
                ))}
            </div>
            <Button loading={busy} disabled={uses.length === 0} data-testid="machine-uses-save" onClick={() => void saveChange({ exerciseIds: usesToSave(uses, m.station, exercises) })}>
              {uses.length === 0 ? "Zaznacz choć jedno" : `Zapisz: ${uses.length} ${exercisesWord(uses.length)}`}
            </Button>
          </>
        )}
        {step === "delete" && (
          <>
            <p className="m-0 text-[14px]" style={sub}>{m.ordinary ? "Treningi i wyniki zostają." : "Treningi zostają. Wyniki z tej maszyny połączą się ze zwykłą na tej siłowni."}</p>
            <div className="grid grid-cols-2 gap-2.5">
              <Button variant="secondary" fullWidth disabled={busy} onClick={back}>Zostaw</Button>
              <Button variant="danger" fullWidth loading={busy} onClick={() => void run(async () => {
                await deleteGymMachine(m.id!);
                if (m.ordinary) keepUnnamed(m.gym, m.station);
                onClose();
              })}>Usuń</Button>
            </div>
          </>
        )}
        {error && <p role="alert" className="m-0 text-[14px]" style={{ color: "var(--gg-error)" }}>{error}</p>}
      </div>
    </Modal>
  );
}
