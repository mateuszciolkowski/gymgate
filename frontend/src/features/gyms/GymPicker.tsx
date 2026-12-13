import { useMemo, useState, type KeyboardEvent } from "react";
import { Button, Switch, TextField } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { useData } from "@/contexts/data";
import { addGym, recentGymIds, useGyms, type GymChoice } from "@/utils/gyms";
import { gymAddress, searchGyms } from "@/utils/gymSearch";
import { showToast } from "@/utils/toast";

interface GymPickerProps {
  value: GymChoice;
  onPick: (choice: GymChoice) => void;
}

const rowClass = "w-full px-3.5 py-2.5 min-h-11 text-left text-[13px] cursor-pointer border-none bg-transparent transition-colors hover:bg-[var(--gg-surface3)]";

/** Search with suggestions, "Bez siłowni" and "Dodaj siłownię" (#249). Sits inside forms, so nothing here submits. */
export function GymPicker({ value, onPick }: GymPickerProps) {
  const { user } = useAuth();
  const { workouts } = useData();
  const gyms = useGyms();
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);

  const defaultGymId = user?.defaultGymId;
  const firstIds = useMemo(() => [...(defaultGymId ? [defaultGymId] : []), ...recentGymIds(workouts)], [defaultGymId, workouts]);
  const results = useMemo(() => searchGyms(gyms, query, firstIds), [gyms, query, firstIds]);

  if (adding) {
    return <AddGym initialName={query.trim()} isAdmin={user?.isAdmin ?? false} onCancel={() => setAdding(false)} onAdded={onPick} />;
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
      </div>
      <div className="max-h-52 overflow-y-auto">
        {!query.trim() && (
          <button type="button" className={rowClass} style={{ color: value.gymName ? "var(--gg-text-muted)" : "var(--gg-a2)" }} onClick={() => onPick({ gymId: null, gymName: "" })}>
            Bez siłowni
          </button>
        )}
        {results.map((gym) => (
          <button key={gym.id} type="button" className={rowClass} onClick={() => onPick({ gymId: gym.id, gymName: gym.name })}>
            <span className="block truncate font-semibold" style={{ color: gym.id === value.gymId ? "var(--gg-a2)" : "var(--gg-text)" }}>
              {gym.name}
            </span>
            <span className="block truncate text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
              {[gymAddress(gym), gym.id === defaultGymId && "domyślna"].filter(Boolean).join(" · ")}
            </span>
          </button>
        ))}
        {query.trim() && results.length === 0 && (
          <p className="px-3.5 py-2 m-0 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>
            Nie ma takiej siłowni na liście.
          </p>
        )}
      </div>
      <div className="flex items-center justify-between gap-2 px-3.5 border-t" style={{ borderColor: "var(--gg-border)" }}>
        <button type="button" className="min-h-11 text-[13px] font-bold cursor-pointer border-none bg-transparent p-0" style={{ color: "var(--gg-a2)" }} onClick={() => setAdding(true)}>
          + Dodaj siłownię
        </button>
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer" className="flex items-center text-[12px]" style={{ color: "var(--gg-text-muted)" }}>
          © OpenStreetMap
        </a>
      </div>
    </div>
  );
}

// Enter in these fields must not submit the workout form around them.
const keepInForm = (e: KeyboardEvent) => {
  if (e.key === "Enter") e.preventDefault();
};

function AddGym({ initialName, isAdmin, onCancel, onAdded }: { initialName: string; isAdmin: boolean; onCancel: () => void; onAdded: (choice: GymChoice) => void }) {
  const [name, setName] = useState(initialName);
  const [street, setStreet] = useState("");
  const [city, setCity] = useState("");
  const [isGlobal, setIsGlobal] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    setSaving(true);
    try {
      const gym = await addGym({
        name: name.trim(),
        ...(street.trim() && { street: street.trim() }),
        ...(city.trim() && { city: city.trim() }),
        ...(isGlobal && { isGlobal }),
      });
      onAdded({ gymId: gym.id, gymName: gym.name });
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Nie udało się dodać siłowni");
      setSaving(false);
    }
  };

  const field = { background: "var(--gg-surface)" };
  return (
    <div className="mt-1.5 rounded-xl p-3 flex flex-col gap-2" style={{ background: "var(--gg-surface2)", border: "1px solid var(--gg-border-med)" }}>
      <TextField value={name} onChange={(e) => setName(e.target.value)} onKeyDown={keepInForm} maxLength={200} placeholder="Nazwa siłowni" aria-label="Nazwa siłowni" style={field} />
      <TextField value={street} onChange={(e) => setStreet(e.target.value)} onKeyDown={keepInForm} maxLength={200} placeholder="Ulica i numer (opcjonalnie)" aria-label="Ulica i numer" style={field} />
      <TextField value={city} onChange={(e) => setCity(e.target.value)} onKeyDown={keepInForm} maxLength={100} placeholder="Miasto (opcjonalnie)" aria-label="Miasto" style={field} />
      {isAdmin ? (
        <Switch checked={isGlobal} onChange={setIsGlobal} label="Widoczna dla wszystkich" description="Bez tego widzisz ją tylko Ty" />
      ) : (
        <p className="m-0 text-[12px]" style={{ color: "var(--gg-text-muted)" }}>Tę siłownię widzisz tylko Ty.</p>
      )}
      <div className="flex gap-2">
        <Button type="button" variant="secondary" className="flex-1" onClick={onCancel}>Wróć</Button>
        <Button type="button" className="flex-1" disabled={!name.trim() || saving} onClick={() => void save()}>Dodaj</Button>
      </div>
    </div>
  );
}
