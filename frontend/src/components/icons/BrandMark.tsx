/** The GymGate mark, a gate over a barbell: the shape of the app icon (mobile/assets/icon.png). Same path as the app's `brand` icon. */
export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" data-testid="brand-mark">
      <path d="M5 16.62V9.48a7 7 0 0114 0v7.14h-2.15V9.48a4.85 4.85 0 00-9.7 0v7.14zM5 18.67h2.17v2.86H5zM16.83 18.67H19v2.86h-2.17zM4.26 17.23h15.48v.87H4.26zM3.21 14.37h0.55a0.5 0.5 0 010.5 0.5v5.58a0.5 0.5 0 01-0.5 0.5h-0.55a0.5 0.5 0 01-0.5-0.5v-5.58a0.5 0.5 0 010.5-0.5zM20.24 14.37h0.55a0.5 0.5 0 010.5 0.5v5.58a0.5 0.5 0 01-0.5 0.5h-0.55a0.5 0.5 0 01-0.5-0.5v-5.58a0.5 0.5 0 010.5-0.5zM1.45 15.17h0.47a0.45 0.45 0 010.45 0.45v4.11a0.45 0.45 0 01-0.45 0.45h-0.47a0.45 0.45 0 01-0.45-0.45v-4.11a0.45 0.45 0 010.45-0.45zM22.08 15.17h0.47a0.45 0.45 0 010.45 0.45v4.11a0.45 0.45 0 01-0.45 0.45h-0.47a0.45 0.45 0 01-0.45-0.45v-4.11a0.45 0.45 0 010.45-0.45z" />
    </svg>
  );
}
