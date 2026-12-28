import { Button, EmptyState } from "@/components/ui";

export function Failed({ error, onRetry }: { error: string; onRetry: () => void }) {
  return (
    <div role="alert">
      <EmptyState title={error} />
      <Button variant="secondary" fullWidth onClick={onRetry}>Spróbuj ponownie</Button>
    </div>
  );
}
