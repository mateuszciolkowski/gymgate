import { Button } from "@/components/ui";
import { leaveView } from "@/utils/viewAs";

/** Over every screen while the admin sees the app as another person (ADR 110). */
export function ViewBanner({ name }: { name: string }) {
  return (
    <div role="status" className="flex items-center gap-3 px-4 py-2" style={{ background: "var(--gg-surface2)", borderBottom: "1px solid var(--gg-a1)" }}>
      <p className="flex-1 min-w-0 m-0 text-[13px] truncate" style={{ color: "var(--gg-text)" }}>
        Oglądasz jako <strong>{name}</strong>
      </p>
      <Button variant="secondary" onClick={() => leaveView()}>Zakończ</Button>
    </div>
  );
}
