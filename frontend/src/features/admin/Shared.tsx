import { useEffect, useState } from "react";
import { Button, ConfirmModal, EmptyState, FormField, Modal, SearchField, TextField } from "@/components/ui";
import { message } from "@/features/coach/coachText";
import { addGym, deleteGym, refreshGyms, saveGym, useGyms, type Gym } from "@/utils/gyms";
import { gymAddress, searchGyms } from "@/utils/gymSearch";
import { showToast } from "@/utils/toast";
import { Row } from "./Row";

const text = { color: "var(--gg-text)" } as const;

function GymForm({ gym, onClose }: { gym: Gym | null; onClose: () => void }) {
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
        <form className="flex flex-col gap-3" onSubmit={(e) => { e.preventDefault(); void run(() => (gym ? saveGym(gym.id, data) : addGym({ ...data, isGlobal: true })), gym ? "Zapisano" : "Dodano siłownię"); }}>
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

/** "Gotowe": what everybody sees (ADR 110). Plans and exercises are changed on their own screens, gyms here. */
export function Shared({ onOpen }: { onOpen: (tab: "plans" | "exercises") => void }) {
  const gyms = useGyms();
  const [query, setQuery] = useState("");
  /** undefined = closed, null = a new one. */
  const [gym, setGym] = useState<Gym | null | undefined>(undefined);
  useEffect(() => void refreshGyms(), []);
  const found = searchGyms(gyms.filter((g) => !g.creatorUserId), query, []);
  return (
    <div className="flex flex-col gap-2.5">
      <Row label="Gotowe plany" desc="Otwórz plan i zmień go dla wszystkich" onClick={() => onOpen("plans")} />
      <Row label="Wspólne ćwiczenia" desc="Otwórz ćwiczenie i zmień je dla wszystkich" onClick={() => onOpen("exercises")} />
      <h2 className="m-0 mt-4 font-barlow font-bold text-[19px]" style={text}>Siłownie</h2>
      <SearchField value={query} onChange={setQuery} placeholder="Nazwa, ulica lub miasto" />
      {found.map((g) => <Row key={g.id} label={g.name} desc={gymAddress(g) || "Bez adresu"} onClick={() => setGym(g)} />)}
      {query.trim() && found.length === 0 && <EmptyState title="Nie ma takiej siłowni" description="Sprawdź pisownię albo ją dodaj." />}
      <Button variant="secondary" fullWidth onClick={() => setGym(null)}>+ Dodaj siłownię</Button>
      {gym !== undefined && <GymForm key={gym?.id ?? "new"} gym={gym} onClose={() => setGym(undefined)} />}
    </div>
  );
}
