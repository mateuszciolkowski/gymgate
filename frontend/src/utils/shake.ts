/**
 * Shake detection on accelerometer samples (#145). Shared with the other client (parity fixture
 * `shared/parity/shake.json`): keep the two copies identical.
 *
 * Samples are in g (1 g = gravity), including gravity: a resting phone reads about 1. A shake is two spikes of the
 * magnitude above `threshold`, a spike at least `spikeGapMs` after the previous one (one physical jolt spans several
 * samples) and both within `windowMs`. After a shake, `debounceMs` of silence.
 */
export interface ShakeOptions {
  threshold: number;
  spikeGapMs: number;
  windowMs: number;
  debounceMs: number;
}

export const SHAKE_OPTIONS: ShakeOptions = { threshold: 2.2, spikeGapMs: 80, windowMs: 700, debounceMs: 1500 };

export interface ShakeState {
  lastSpikeAt: number | null;
  lastShakeAt: number | null;
}

export const INITIAL_SHAKE_STATE: ShakeState = { lastSpikeAt: null, lastShakeAt: null };

/** Feeds one sample (`t` in ms, `x`/`y`/`z` in g); returns the next state and whether this sample completes a shake. */
export function stepShake(
  state: ShakeState,
  t: number,
  x: number,
  y: number,
  z: number,
  options: ShakeOptions = SHAKE_OPTIONS,
): { state: ShakeState; shake: boolean } {
  if (Math.sqrt(x * x + y * y + z * z) < options.threshold) return { state, shake: false };
  const { lastSpikeAt, lastShakeAt } = state;
  if (lastShakeAt !== null && t - lastShakeAt < options.debounceMs) return { state, shake: false };
  if (lastSpikeAt !== null && t - lastSpikeAt < options.spikeGapMs) return { state, shake: false };
  if (lastSpikeAt !== null && t - lastSpikeAt <= options.windowMs) {
    return { state: { lastSpikeAt: null, lastShakeAt: t }, shake: true };
  }
  return { state: { lastSpikeAt: t, lastShakeAt }, shake: false };
}
