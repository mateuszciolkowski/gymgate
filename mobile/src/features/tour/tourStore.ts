// What was seen lives in the device store; this only tells the guide to read it again.
let version = 0;
const listeners = new Set<() => void>();

export const tourVersion = (): number => version;

export function subscribeTour(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function tourChanged(): void {
  version++;
  listeners.forEach((l) => l());
}
