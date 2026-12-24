/** The first data of this device is on its way (after a login). It fades in late, because a normal start is over sooner. */
export function LoadingData() {
  return (
    <div role="status" className="gg-late min-h-full flex flex-col items-center justify-center gap-3 px-8 text-center">
      <span className="w-10 h-10 rounded-full border-2 animate-spin" style={{ borderColor: "var(--gg-a1)", borderTopColor: "transparent" }} />
      <span className="text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Pobieranie danych…</span>
    </div>
  );
}
