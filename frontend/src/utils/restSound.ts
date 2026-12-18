// End-of-rest beep (#339 follow-up), generated with the Web Audio API: no audio file, no dependency.
// The app has no audio module (mobile/docs/DECYZJE.md), so this is PWA-only and not a parity fixture.

export const REST_SOUND_STORAGE_KEY = "gymgate-rest-sound";

/** The sound is on unless the device says "0" (it only matters while the timer itself is on). */
export const parseRestSound = (raw: string | null): boolean => raw !== "0";

type AudioCtor = typeof AudioContext;
let ctx: AudioContext | null = null;

function context(): AudioContext | null {
  try {
    if (!ctx) {
      const Ctor: AudioCtor | undefined = window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioCtor }).webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    return ctx;
  } catch {
    return null;
  }
}

/** Call from a user gesture (a saved set): iOS Safari only lets a context that was resumed by a tap play later. */
export function primeRestSound(): void {
  try {
    const c = context();
    if (c && c.state !== "running") void c.resume().catch(() => {});
  } catch {
    // no Web Audio: the vibration and the label still work
  }
}

/** Two short soft tones (A5, then C#6) with a quick attack and decay, so there is no click. Silent where Web Audio is missing. */
export function playRestSound(): void {
  try {
    const c = context();
    if (!c) return;
    if (c.state !== "running") void c.resume().catch(() => {});
    const t0 = c.currentTime + 0.02;
    [880, 1108.73].forEach((freq, i) => {
      const start = t0 + i * 0.18;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.25, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.14);
      osc.connect(gain).connect(c.destination);
      osc.start(start);
      osc.stop(start + 0.15);
    });
  } catch {
    // never break the timer over a beep
  }
}

/** Test hook: forget the shared context. */
export const resetRestSoundForTests = (): void => {
  ctx = null;
};
