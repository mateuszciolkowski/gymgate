import { TextField } from "@/components/ui";
import { nameIdeas } from "@/utils/myMachines";

/** The name of a machine with a few ready ones to tap. */
export function MachineNameField({ label, value, station, taken, onChange, testId, autoFocus, ideas = true }: { ideas?: boolean; label: string; value: string; station: string | null; /** Names already given at the gym. */ taken: readonly (string | null)[]; onChange: (value: string) => void; testId: string; autoFocus?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-[14px] font-semibold" style={{ color: "var(--gg-text)" }}>
        {label}
        <TextField autoFocus={autoFocus} value={value} onChange={(e) => onChange(e.target.value)} placeholder={`np. ${nameIdeas(station, taken)[0] ?? "Po prawej"}`} maxLength={40} data-testid={testId} />
      </label>
      <div className="flex flex-wrap gap-1.5">
        {(ideas ? nameIdeas(station, taken) : []).map((idea) => (
          <button
            key={idea}
            type="button"
            onClick={() => onChange(idea)}
            className="gg-chip min-h-11 px-3.5 rounded-full border text-[13px] font-semibold bg-transparent cursor-pointer"
            style={{ color: "var(--gg-text-sub)", borderColor: value === idea ? "var(--gg-a1)" : "var(--gg-border-med)" }}
          >
            {idea}
          </button>
        ))}
      </div>
    </div>
  );
}
