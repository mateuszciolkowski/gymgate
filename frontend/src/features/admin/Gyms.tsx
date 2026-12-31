import { lazy, Suspense, useEffect, useState } from "react";
import { Button, ConfirmModal, EmptyState, FormField, Modal, SearchField, TextField } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { useKeptState } from "@/hooks/useKeptState";
import { findAddress } from "@/utils/findAddress";
import type { Position } from "@/utils/gymNear";
import { addGym, deleteGym, refreshGyms, saveGym, useGyms, type Gym } from "@/utils/gyms";
import { gymAddress, searchGyms } from "@/utils/gymSearch";
import { showToast } from "@/utils/toast";
import { Machines } from "./Machines";
import { Row } from "./Row";

// The map library is large, so it loads with the first pin.
const PinMap = lazy(() => import("@/features/gyms/PinMap").catch(() => ({ default: () => <p className="m-0 text-[13px]">Nie udało się wczytać mapy.</p> })));

function GymForm({ gym, onSaved, onClose }: { gym: Gym | null; onSaved: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(gym?.name ?? "");
  const [street, setStreet] = useState(gym?.street ?? "");
  const [city, setCity] = useState(gym?.city ?? "");
  const [website, setWebsite] = useState(gym?.website ?? "");
  const [position, setPosition] = useState<Position | null>(gym?.latitude != null && gym.longitude != null ? { latitude: gym.latitude, longitude: gym.longitude } : null);
  /** The address the pin was found for; a pin set by hand stays when the address changes. */
  const [foundFor, setFoundFor] = useState(position ? `${street}|${city}` : null);
  const [byHand, setByHand] = useState(false);
  const [mapOpen, setMapOpen] = useState(position !== null);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const run = async (work: () => Promise<unknown>, done?: string) => {
    setBusy(true);
    setError(null);
    try {
      const text = await work();
      showToast(done ?? String(text));
      onClose();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };
  const address = `${street.trim()}|${city.trim()}`;
  const site = website.trim() && !/^https?:\/\//i.test(website.trim()) ? `https://${website.trim()}` : website.trim();
  /** The pin for the address as it is now; asks the map service only when the address changed and nobody set the pin. */
  const locate = async (): Promise<Position | null> => {
    if (byHand || foundFor === address || address === "|") return position;
    const found = await findAddress(street, city);
    setPosition(found);
    setFoundFor(address);
    return found;
  };
  const show = async () => {
    setBusy(true);
    setNote(null);
    try {
      setNote((await locate()) ? "Jeśli pinezka jest obok, przesuń ją." : "Nie ma tego adresu na mapie. Dotknij mapy, żeby postawić pinezkę.");
    } catch {
      setNote("Nie udało się sprawdzić adresu. Dotknij mapy, żeby postawić pinezkę.");
    }
    setMapOpen(true);
    setBusy(false);
  };
  const save = async () => {
    // No answer about a changed address: better no place than the old one.
    const at = await locate().catch(() => null);
    const data = { name: name.trim(), street: street.trim(), city: city.trim(), latitude: at?.latitude ?? null, longitude: at?.longitude ?? null, website: site };
    await (gym ? saveGym(gym.id, data) : addGym({ ...data, isGlobal: true }));
    onSaved(data.name);
    return at ? (gym ? "Zapisano" : "Dodano siłownię, jest na mapie") : "Zapisano, ale bez miejsca na mapie";
  };
  return (
    <>
      <Modal isOpen={!deleting} onClose={onClose} title={gym ? "Zmień siłownię" : "Dodaj siłownię"} subtitle="Widzą ją wszyscy" maxWidth="sm">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void run(save); }}>
          <FormField label="Nazwa"><TextField value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></FormField>
          <FormField label="Ulica i numer"><TextField value={street} maxLength={200} onChange={(e) => setStreet(e.target.value)} /></FormField>
          <FormField label="Miasto"><TextField value={city} maxLength={100} onChange={(e) => setCity(e.target.value)} /></FormField>
          <Button type="button" variant="secondary" fullWidth disabled={busy} onClick={() => void show()}>Pokaż na mapie</Button>
          {note && <p role="status" className="m-0 text-[13px]" style={{ color: "var(--gg-text-sub)" }}>{note}</p>}
          {mapOpen && (
            <Suspense fallback={<p className="m-0 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Wczytywanie mapy…</p>}>
              <PinMap position={position} onChange={(p) => { setPosition(p); setByHand(true); }} />
            </Suspense>
          )}
          <FormField label="Strona (opcjonalnie)"><TextField value={website} maxLength={500} inputMode="url" autoCapitalize="none" placeholder="np. zdrofit.pl" onChange={(e) => setWebsite(e.target.value)} /></FormField>
          {error && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
          <Button type="submit" fullWidth loading={busy} disabled={!name.trim()}>{gym ? "Zapisz" : "Dodaj"}</Button>
          {gym && <Button type="button" variant="ghost" fullWidth disabled={busy} onClick={() => setDeleting(true)}>Usuń siłownię</Button>}
        </form>
      </Modal>
      <ConfirmModal
        title="Usuń siłownię"
        message={deleting ? `Usunąć „${gym!.name}”? Zniknie z listy u wszystkich.` : null}
        confirmLabel="Usuń siłownię"
        onClose={() => setDeleting(false)}
        onConfirm={() => { setDeleting(false); void run(() => deleteGym(gym!.id), "Usunięto siłownię"); }}
      />
    </>
  );
}

const VIEWS = [["gyms", "Siłownie"], ["machines", "Maszyny"]] as const;

/** What everybody finds at gyms: the shared gyms (ADR 110) and the ready machines there (ADR 167). */
export function Gyms() {
  const [view, setView] = useKeptState<(typeof VIEWS)[number][0]>("admin.gymView", "gyms");
  return (
    <>
      <div role="tablist" aria-label="Siłownie czy maszyny" className="gg-tabs gg-tabs-quiet flex mb-4">
        {VIEWS.map(([key, name]) => (
          <button key={key} type="button" role="tab" aria-selected={view === key} onClick={() => setView(key)} className="gg-tab flex-1 min-h-11 px-2 text-[14px] font-bold cursor-pointer transition-all">{name}</button>
        ))}
      </div>
      {view === "gyms" ? <GymList /> : <Machines />}
    </>
  );
}

function GymList() {
  const gyms = useGyms();
  const [query, setQuery] = useKeptState("admin.gyms", "");
  /** undefined = closed, null = a new one. */
  const [gym, setGym] = useState<Gym | null | undefined>(undefined);
  useEffect(() => void refreshGyms(), []);
  const shared = gyms.filter((g) => !g.creatorUserId);
  const found = searchGyms(shared, query, []);
  return (
    <div className="flex flex-col gap-2.5">
      <Button variant="secondary" fullWidth onClick={() => setGym(null)}>+ Nowa siłownia</Button>
      <SearchField value={query} onChange={setQuery} placeholder="Nazwa, ulica lub miasto" />
      {/* Too many to list them all (~1.6k): a search shows them, and a saved one is searched for at once. */}
      {!query.trim() && shared.length > 0 && <EmptyState title="Wpisz, czego szukasz" description={`Wspólne siłownie: ${shared.length}. Pokażą się po wpisaniu nazwy, ulicy lub miasta.`} />}
      {found.map((g) => <Row key={g.id} label={g.name} desc={gymAddress(g) || "Bez adresu"} onClick={() => setGym(g)} />)}
      {query.trim() && found.length === 0 && <EmptyState title="Nie ma takiej siłowni" description="Sprawdź pisownię albo ją dodaj." />}
      {gym !== undefined && <GymForm key={gym?.id ?? "new"} gym={gym} onSaved={setQuery} onClose={() => setGym(undefined)} />}
    </div>
  );
}
