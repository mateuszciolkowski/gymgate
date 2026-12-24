import { Button } from "@/components/ui/Button";

/** Instead of a screen whose file could not be fetched (#477). */
export function LoadFailed() {
  return (
    <div role="alert" className="px-5 pt-10 flex flex-col items-center gap-4 text-center">
      <p className="m-0 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Nie udało się wczytać tego ekranu. Sprawdź internet i spróbuj ponownie.</p>
      <Button variant="secondary" onClick={() => window.location.reload()}>Odśwież</Button>
    </div>
  );
}
