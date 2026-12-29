import { useEffect, useState } from "react";
import { Button, ConfirmModal, EmptyState, FormField, Modal, SearchField, TextField } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { useKeptState } from "@/hooks/useKeptState";
import { addGym, deleteGym, refreshGyms, saveGym, useGyms, type Gym } from "@/utils/gyms";
import { gymAddress, searchGyms } from "@/utils/gymSearch";
import { showToast } from "@/utils/toast";
import { Row } from "./Row";

function GymForm({ gym, onSaved, onClose }: { gym: Gym | null; onSaved: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(gym?.name ?? "");
  const [street, setStreet] = useState(gym?.street ?? "");
  const [city, setCity] = useState(gym?.city ?? "");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const run = async (work: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setError(null);
    try {
      await work();
      showToast(done);
      onClose();
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  };
  const data = { name: name.trim(), street: street.trim(), city: city.trim() };
  return (
    <>
      <Modal isOpen={!deleting} onClose={onClose} title={gym ? "Zmień siłownię" : "Dodaj siłownię"} subtitle="Widzą ją wszyscy" maxWidth="sm">
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void run(() => (gym ? saveGym(gym.id, data) : addGym({ ...data, isGlobal: true }).then(() => undefined)).then(() => onSaved(data.name)), gym ? "Zapisano" : "Dodano siłownię"); }}>
          <FormField label="Nazwa"><TextField value={name} maxLength={200} onChange={(e) => setName(e.target.value)} /></FormField>
          <FormField label="Ulica i numer"><TextField value={street} maxLength={200} onChange={(e) => setStreet(e.target.value)} /></FormField>
          <FormField label="Miasto"><TextField value={city} maxLength={100} onChange={(e) => setCity(e.target.value)} /></FormField>
          {error && <p role="alert" className="m-0 text-[13px] font-semibold" style={{ color: "var(--gg-error)" }}>{error}</p>}
          <Button type="submit" fullWidth loading={busy} disabled={!data.name}>{gym ? "Zapisz" : "Dodaj"}</Button>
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

/** "Siłownie": the shared ones (ADR 110). */
export function Gyms() {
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
