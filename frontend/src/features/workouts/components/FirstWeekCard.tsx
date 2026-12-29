import { Button, Invite } from "@/components/ui";

const DAYS = ["pn", "wt", "śr", "cz", "pt", "sb", "nd"];

/** Historia and Statystyki before the first finished workout (ADR 141): the week to fill, with today marked. */
export function FirstWeekCard({ onStart }: { /** Missing while a workout is in progress: its card is above. */ onStart?: () => void }) {
  const today = (new Date().getDay() + 6) % 7;
  return (
    <section data-testid="first-week" className="gg-card gg-look-card p-4">
      <Invite title="Twój pierwszy tydzień" text="Po każdym treningu zapełni się jeden dzień, a tu zobaczysz serie, czas i rekordy.">
        <div className="grid grid-cols-7 gap-1.5 text-center text-[13px] max-w-[420px]" aria-hidden="true">
          {DAYS.map((day, i) => (
            <span key={day} style={{ color: i === today ? "var(--gg-text)" : "var(--gg-text-muted)", fontWeight: i === today ? 700 : 400 }}>
              <span className="block aspect-square rounded-full mb-1" style={i === today ? { border: "2px solid var(--gg-a1)", background: "var(--gg-tag-bg)" } : { border: "2px dashed var(--gg-surface3)" }} />
              {day}
            </span>
          ))}
        </div>
        {onStart && <Button size="lg" fullWidth onClick={onStart}>Zacznij pierwszy trening</Button>}
      </Invite>
    </section>
  );
}
