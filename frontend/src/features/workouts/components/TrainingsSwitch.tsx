const VIEWS = [
  { id: "trainings", label: "Treningi" },
  { id: "stats", label: "Statystyki" },
] as const;

/**
 * "Treningi | Statystyki" on top of the Historia tab (ADR 057, 063): the two screens stay separate and this strip
 * switches between them, in the theme's tab look (`gg-tabs`), without the accent fill in the "pill" themes (ADR 078). Same as the app's TrainingsSwitch.
 */
export function TrainingsSwitch({ value, onChange }: { value: "trainings" | "stats"; onChange: (view: "trainings" | "stats") => void }) {
  return (
    <div className="px-5 pt-4 max-w-2xl mx-auto wide:hidden">
      <div role="tablist" aria-label="Historia" className="gg-tabs gg-tabs-quiet flex" data-testid="trainings-switch">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            data-tour={v.id === "stats" ? "stats" : undefined}
            aria-selected={v.id === value}
            onClick={() => v.id !== value && onChange(v.id)}
            className="gg-tab flex-1 min-h-9 px-2 text-[13px] font-bold cursor-pointer transition-all"
          >
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}
