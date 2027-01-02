import { lazy, Suspense, useMemo, useState, type ButtonHTMLAttributes, type KeyboardEvent } from "react";
import { Button, ConfirmModal, FormField, Modal, Switch, TextField } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { addGym, deleteGym, recentGymIds, saveGym, useGyms, type Gym, type GymChoice } from "@/utils/gyms";
import { refreshGymMachines } from "@/utils/gymMachines";
import { nearestGyms, type Position } from "@/utils/gymNear";
import { gymAddress, searchGyms } from "@/utils/gymSearch";
import { showToast } from "@/utils/toast";

// The map library is large, so it loads only when the map is opened. It is not precached: on a link that looks
// online but is not (or after a deploy removed the old chunk) the import fails, and that shows a message instead of
// reaching the root error boundary, which would replace the whole app.
// React.lazy keeps a failed import's fallback forever, so after a failure the next opening of the map makes a fresh one.
let mapImportFailed = false;
const loadGymMap = () =>
  lazy(() =>
    import("./GymMap").catch(() => {
      mapImportFailed = true;
      return { default: () => mapMessage("Nie udało się wczytać mapy. Wyszukiwarka działa dalej.") };
    }),
  );
let GymMap = loadGymMap();

interface GymPickerProps {
  value: GymChoice;
  onPick: (choice: GymChoice) => void;
  /** Another person's gym (ADR 175): the shared gyms and that person's own, without adding one. */
  ownGyms?: Gym[];
}

const rowClass = "w-full px-3.5 py-2.5 min-h-11 text-left text-[13px] cursor-pointer border-none bg-transparent transition-colors hover:bg-[var(--gg-surface3)]";

const mapMessage = (text: string) => (
  <p className="m-0 px-3.5 py-3 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>{text}</p>
);

/** Search with suggestions, "Bez siłowni", "Dodaj siłownię" (#249), the map and "W pobliżu" (#250). Sits inside forms, so nothing here submits. */
export function GymPicker({ value, onPick, ownGyms }: GymPickerProps) {
  const { user } = useAuth();
  const { workouts, isOnline } = useData();
  const known = useGyms();
  const gyms = useMemo(() => (ownGyms ? [...known.filter((g) => !g.creatorUserId), ...ownGyms] : known), [known, ownGyms]);
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<Gym | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const openMap = () => {
    if (mapImportFailed) {
      mapImportFailed = false;
      GymMap = loadGymMap();
    }
    setMapOpen(true);
  };
  const [locating, setLocating] = useState(false);
  // Kept only while the picker is open; never stored or sent to our server.
  const [position, setPosition] = useState<Position | null>(null);

  const defaultGymId = ownGyms ? value.gymId : user?.defaultGymId;
  const firstIds = useMemo(() => [...(defaultGymId ? [defaultGymId] : []), ...(ownGyms ? ownGyms.map((g) => g.id) : [...recentGymIds(workouts), ...known.filter((g) => g.creatorUserId && g.creatorUserId === user?.id).map((g) => g.id)])], [defaultGymId, workouts, ownGyms, known, user?.id]);
  const results = useMemo<Array<{ gym: Gym; distance?: string }>>(
    () => (position && !query.trim() ? nearestGyms(gyms, position) : searchGyms(gyms, query, firstIds).map((gym) => ({ gym }))),
    [gyms, query, firstIds, position],
  );

  const locate = () => {
    if (isOnline) openMap();
    if (!navigator.geolocation) return showToast("Ta przeglądarka nie podaje lokalizacji");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setQuery("");
        setPosition({ latitude: coords.latitude, longitude: coords.longitude });
      },
      (error) => {
        setLocating(false);
        showToast(error.code === error.PERMISSION_DENIED ? "Brak zgody na lokalizację. Wyszukaj siłownię albo przesuń mapę." : "Nie udało się ustalić położenia");
      },
      { timeout: 10_000, maximumAge: 60_000 },
    );
  };

  const website = gyms.find((g) => g.id === value.gymId)?.website;
  const nearby = <Toggle pressed={position !== null} disabled={locating} onClick={locate}>{locating ? "Szukam…" : "W pobliżu"}</Toggle>;

  if (adding) {
    return <GymForm initialName={query.trim()} isAdmin={user?.isAdmin ?? false} onCancel={() => setAdding(false)} onSaved={onPick} />;
  }
  if (editing) {
    const done = (choice: GymChoice) => {
      setEditing(null);
      if (editing.id === value.gymId) onPick(choice);
    };
    return <GymForm gym={editing} initialName={editing.name} isAdmin={false} onCancel={() => setEditing(null)} onSaved={done} onDeleted={() => done({ gymId: null, gymName: "" })} />;
  }

  return (
    <div className="mt-1.5 rounded-xl overflow-hidden" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }}>
      <div className="p-2">
        <TextField
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={keepInForm}
          placeholder="Nazwa, ulica albo miasto"
          aria-label="Szukaj siłowni"
          autoComplete="off"
          enterKeyHint="search"
          style={{ background: "var(--gg-surface)" }}
        />
        <div className="flex gap-2 mt-2">
          <Toggle onClick={openMap}>Mapa</Toggle>
          {nearby}
        </div>
        {value.gymName && (
          <Toggle className="w-full mt-2" onClick={() => onPick({ gymId: null, gymName: "" })}>✕ Bez siłowni</Toggle>
        )}
        {website && <a href={website} target="_blank" rel="noreferrer" className="flex min-h-11 items-center px-1.5 text-[13px] font-bold" style={{ color: "var(--gg-a2)" }}>Strona siłowni</a>}
      </div>
      <Modal isOpen={mapOpen} onClose={() => setMapOpen(false)} title="Mapa siłowni" subtitle="Dotknij znacznika, żeby wybrać siłownię" maxWidth="lg">
        {isOnline ? (
          <div className="rounded-xl overflow-hidden" style={{ border: "1px solid var(--gg-border-med)" }}>
            <Suspense fallback={mapMessage("Wczytywanie mapy…")}>
              <GymMap gyms={gyms} position={position} onPick={(gym) => onPick({ gymId: gym.id, gymName: gym.name })} fallback={mapMessage("Nie udało się wczytać mapy. Wyszukiwarka działa dalej.")} />
            </Suspense>
          </div>
        ) : (
          mapMessage("Mapa wymaga internetu. Wyszukiwarka działa dalej.")
        )}
        <div className="flex mt-3">{nearby}</div>
      </Modal>
      <div className="max-h-52 overflow-y-auto">
        {results.map(({ gym, distance }) => (
          <div key={gym.id} className="flex items-center">
          <button type="button" className={`${rowClass} min-w-0 flex-1`} onClick={() => onPick({ gymId: gym.id, gymName: gym.name })}>
            <span className="block truncate font-semibold" style={{ color: gym.id === value.gymId ? "var(--gg-a2)" : "var(--gg-text)" }}>
              {gym.name}
            </span>
            <span className="block truncate text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
              {[distance, gymAddress(gym), gym.id === defaultGymId && "domyślna"].filter(Boolean).join(" · ")}
            </span>
          </button>
          {!ownGyms && gym.creatorUserId && gym.creatorUserId === user?.id && (
            <button type="button" aria-label={`Zmień siłownię ${gym.name}`} className="w-11 h-11 mr-1.5 shrink-0 flex items-center justify-center cursor-pointer border-none bg-transparent" style={{ color: "var(--gg-text-sub)" }} onClick={() => setEditing(gym)}>
              <svg className="gg-icon" aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
              </svg>
            </button>
          )}
          </div>
        ))}
        {query.trim() && results.length === 0 && (
          <p className="px-3.5 py-2 m-0 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
            Nie ma takiej siłowni na liście.
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 px-3.5 border-t" style={{ borderColor: "var(--gg-border)" }}>
        {!ownGyms && (
          <button type="button" className="min-h-11 text-[13px] font-bold cursor-pointer border-none bg-transparent p-0" style={{ color: "var(--gg-a2)" }} onClick={() => setAdding(true)}>
            + Dodaj siłownię
          </button>
        )}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="flex min-h-11 items-center text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
          © OpenStreetMap
        </a>
      </div>
    </div>
  );
}

function Toggle({ pressed, className = "flex-1", ...props }: { pressed?: boolean } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={`${className} min-h-11 rounded-xl text-[13px] font-bold cursor-pointer transition-colors disabled:opacity-60`}
      style={{ background: "var(--gg-surface)", border: `1px solid ${pressed ? "var(--gg-a1)" : "var(--gg-border)"}`, color: pressed ? "var(--gg-a2)" : "var(--gg-text)" }}
      {...props}
    />
  );
}

// Enter in these fields must not submit the workout form around them.
const keepInForm = (e: KeyboardEvent) => {
  if (e.key === "Enter") e.preventDefault();
};

interface GymFormProps {
  /** The user's own gym to change; without it a new one is added. */
  gym?: Gym;
  initialName: string;
  isAdmin: boolean;
  onCancel: () => void;
  onSaved: (choice: GymChoice) => void;
  onDeleted?: () => void;
}

function GymForm({ gym: own, initialName, isAdmin, onCancel, onSaved, onDeleted }: GymFormProps) {
  const { user, refreshUser } = useAuth();
  const [name, setName] = useState(initialName);
  const [street, setStreet] = useState(own?.street ?? "");
  const [city, setCity] = useState(own?.city ?? "");
  const [deleting, setDeleting] = useState(false);
  const [isGlobal, setIsGlobal] = useState(false);
  const [saving, setSaving] = useState(false);
  // Shown under the name field, which is what the server rejects (WCAG 3.3.1, #208).
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    try {
      if (own) {
        const change = { name: name.trim(), street: street.trim(), city: city.trim() };
        // Another address is another place: the pin of the old one goes.
        await saveGym(own.id, { ...change, ...((change.street !== (own.street ?? "") || change.city !== (own.city ?? "")) && { latitude: null, longitude: null }) });
        return onSaved({ gymId: own.id, gymName: change.name });
      }
      const gym = await addGym({
        name: name.trim(),
        ...(street.trim() && { street: street.trim() }),
        ...(city.trim() && { city: city.trim() }),
        ...(isGlobal && { isGlobal }),
      });
      onSaved({ gymId: gym.id, gymName: gym.name });
    } catch (error) {
      setError(error instanceof Error ? error.message : "Nie udało się zapisać siłowni");
      setSaving(false);
    }
  };
  const remove = async () => {
    setDeleting(false);
    setSaving(true);
    try {
      await deleteGym(own!.id);
      void refreshGymMachines();
      if (user?.defaultGymId === own!.id) void refreshUser();
      onDeleted?.();
    } catch (error) {
      setError(error instanceof Error ? error.message : "Nie udało się usunąć siłowni");
      setSaving(false);
    }
  };

  const field = { background: "var(--gg-surface)" };
  return (
    <div className="mt-1.5 rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }}>
      <FormField error={error} className="">
        <TextField
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          onKeyDown={keepInForm}
          maxLength={200}
          placeholder="Nazwa siłowni"
          aria-label="Nazwa siłowni"
          style={field}
        />
      </FormField>
      <TextField value={street} onChange={(e) => setStreet(e.target.value)} onKeyDown={keepInForm} maxLength={200} placeholder="Ulica i numer (opcjonalnie)" aria-label="Ulica i numer" style={field} />
      <TextField value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={keepInForm} maxLength={100} placeholder="Miasto (opcjonalnie)" aria-label="Miasto" style={field} />
      {isAdmin ? (
        <Switch checked={isGlobal} onChange={setIsGlobal} label="Widoczna dla wszystkich" description="Bez tego widzisz ją tylko Ty" />
      ) : (
        <p className="m-0 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>Tę siłownię widzisz tylko Ty.</p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onCancel}>Wróć</Button>
        <Button type="button" className="flex-1" disabled={!name.trim() || saving} onClick={() => void save()}>{own ? "Zapisz" : "Dodaj"}</Button>
      </div>
      {own && <Button type="button" variant="ghost" fullWidth disabled={saving} onClick={() => setDeleting(true)}>Usuń siłownię</Button>}
      <ConfirmModal title="Usuń siłownię" message={deleting ? `Usunąć „${own!.name}”? Treningi zostaną, ale znikną maszyny dodane w tej siłowni i ich zdjęcia.` : null} confirmLabel="Usuń siłownię" onClose={() => setDeleting(false)} onConfirm={() => void remove()} />
    </div>
  );
}
