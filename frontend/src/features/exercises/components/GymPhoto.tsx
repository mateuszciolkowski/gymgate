import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { deleteGymPhoto, loadGymPhoto, photoSrc, saveGymPhoto, shrinkPhoto } from "@/utils/gymPhoto";

const messageOf = (error: unknown) => (error instanceof Error ? error.message : "Nie udało się. Spróbuj ponownie.");

/** "Moje zdjęcie" in the menu of an exercise (#656): the user's own photo of the machine for this exercise in this gym (#502). */
export function GymPhoto({ exerciseId, gymId }: { exerciseId: string; gymId: string }) {
  const [image, setImage] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "failed" | "ready" | "busy">("loading");
  const [error, setError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(
    () =>
      loadGymPhoto(exerciseId, gymId).then(
        (loaded) => {
          setImage(loaded);
          setState("ready");
        },
        (e) => {
          setError(messageOf(e));
          setState("failed");
        },
      ),
    [exerciseId, gymId],
  );
  useEffect(() => void load(), [load]);

  const run = async (change: () => Promise<string | null>) => {
    setState("busy");
    setError(null);
    try {
      setImage(await change());
      setIsDeleting(false);
    } catch (e) {
      setError(messageOf(e));
    }
    setState("ready");
  };

  const busy = state === "busy";
  return (
    <div className="flex flex-col gap-3" data-testid="gym-photo">
      {state === "loading" && (
        <p role="status" className="m-0 py-6 text-center text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          Wczytuję zdjęcie
        </p>
      )}
      {image && <img src={photoSrc(image)} alt="Moje zdjęcie maszyny" className="block mx-auto max-w-full rounded-xl" style={{ maxHeight: "55dvh", border: "1px solid var(--gg-border)" }} />}
      {state !== "loading" && state !== "failed" && !image && (
        <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>
          Dodaj zdjęcie maszyny, na której robisz to ćwiczenie na tej siłowni. Widzisz je tylko Ty.
        </p>
      )}
      {error && (
        <p role="alert" className="m-0 text-[14px]" style={{ color: "var(--gg-error)" }}>
          {error}
        </p>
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
          if (file) void run(async () => saveGymPhoto(exerciseId, gymId, await shrinkPhoto(file)));
        }}
      />
      {state === "failed" ? (
        <Button
          variant="secondary"
          fullWidth
          onClick={() => {
            setState("loading");
            setError(null);
            void load();
          }}
        >
          Spróbuj ponownie
        </Button>
      ) : state !== "loading" && isDeleting ? (
        <div className="flex gap-2.5">
          <Button variant="secondary" fullWidth disabled={busy} onClick={() => setIsDeleting(false)}>
            Zostaw
          </Button>
          <Button variant="danger" fullWidth loading={busy} onClick={() => void run(async () => (await deleteGymPhoto(exerciseId, gymId), null))}>
            Usuń zdjęcie
          </Button>
        </div>
      ) : state !== "loading" ? (
        <div className="flex gap-2.5">
          {image && (
            <Button variant="secondary" fullWidth disabled={busy} onClick={() => (setError(null), setIsDeleting(true))}>
              Usuń
            </Button>
          )}
          <Button variant={image ? "secondary" : "primary"} fullWidth loading={busy} loadingText="Zapisuję" onClick={() => input.current?.click()}>
            {image ? "Zmień" : "Dodaj zdjęcie"}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
