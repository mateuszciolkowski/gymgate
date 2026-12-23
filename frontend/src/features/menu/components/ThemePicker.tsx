import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useBackLayer } from "@/hooks/useBackLayer";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";
import { isDarkTheme, loadCustomTheme, saveCustomTheme, switchMode, themeClasses, type Theme } from "@/hooks/useTheme";
import { CUSTOM_ACCENTS, hexToHsv, hsvToHex, type CustomThemeSettings } from "@/utils/customTheme";
import type { ThemeMode } from "@/utils/themeMode";
import { RowChevron } from "@/components/icons";
import { NavTabIcon } from "@/components/navigation/BottomNavigation";
import { CALM_THEMES, CLASSIC_THEMES, CRAZY_THEMES, type ThemeFamily } from "./themeOptions";

/** A piece of a workout in the theme in use: every tap below changes it at once. */
function LivePreview() {
  return (
    <div data-testid="theme-preview" aria-hidden="true" className="gg-card gg-band gg-look-card p-4">
      <div className="flex items-center gap-3">
        <span className="w-11 h-11 shrink-0 rounded-xl flex items-center justify-center" style={{ background: "var(--gg-surface2)", color: "var(--gg-a2)" }}>
          <NavTabIcon index={2} size={22} />
        </span>
        <span className="flex-1 min-w-0">
          <span className="block font-barlow font-bold text-[16px] truncate" style={{ color: "var(--gg-text)" }}>Wyciskanie hantli leżąc</span>
          <span className="block text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Klatka · 2 z 3 serii</span>
        </span>
        <span className="font-barlow font-bold text-[18px] num-tabular" style={{ color: "var(--gg-text)" }}>31:06</span>
      </div>
      <div className="flex items-center gap-2 min-h-11 mt-1">
        <svg className="shrink-0 mx-1.5" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" style={{ color: "var(--gg-a2)" }}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
        <span className="flex-1 text-[14px]" style={{ color: "var(--gg-text-sub)" }}>Seria 1</span>
        <span className="text-[12px] font-bold rounded-lg px-2 py-0.5" style={{ color: "var(--gg-medal)", background: "var(--gg-medal-bg)" }}>rekord</span>
        <span className="font-barlow font-extrabold text-[17px] num-tabular" style={{ color: "var(--gg-text)" }}>
          28 <span className="text-[13px] font-medium" style={{ color: "var(--gg-text-muted)" }}>kg ×</span> 10
        </span>
      </div>
      <div className="gg-btn mt-1 h-11 flex items-center justify-center text-[15px] font-bold" style={{ background: "var(--gg-btn-bg)", color: "var(--gg-on-accent)" }}>
        Zapisz serię
      </div>
    </div>
  );
}

/** One theme as its background, a card and its accent; the theme class gives the tile that theme's own tokens. */
function Swatch({ id, label, active, onPick }: { id: Theme; label: string; active: boolean; onPick: () => void }) {
  return (
    <button
      type="button"
      data-testid={`theme-${id}`}
      aria-pressed={active}
      onClick={onPick}
      className="min-w-0 p-0 flex flex-col items-center gap-1.5 bg-transparent border-none cursor-pointer transition-transform active:scale-[0.97]"
    >
      <span className="block w-full rounded-[14px]" style={{ outline: active ? "2px solid var(--gg-a1)" : "none", outlineOffset: 2 }}>
        <span
          className={`${themeClasses(id)} w-full h-[58px] rounded-[14px] p-2 flex flex-col justify-between`}
          style={{ background: "var(--gg-bg)", border: "1px solid var(--gg-border-strong)" }}
        >
          <span className="block w-full h-[17px] rounded-[5px]" style={{ background: "var(--gg-surface2)" }} />
          <span className="flex items-center justify-between">
            <span className="block w-3/5 h-[17px] rounded-[5px]" style={{ background: "var(--gg-a1)" }} />
            {active && (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ color: "var(--gg-text)" }}>
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </span>
        </span>
      </span>
      <span className="max-w-full truncate text-[13px]" style={{ color: active ? "var(--gg-a2)" : "var(--gg-text)", fontWeight: active ? 700 : 500 }}>
        {label}
      </span>
    </button>
  );
}

const MODES = [
  { id: "dark", label: "Ciemny" },
  { id: "light", label: "Jasny" },
  { id: "system", label: "Jak telefon" },
] as const;

type Hsv = { h: number; s: number; v: number };
const HEX_INPUT = /^#?[0-9A-Fa-f]{6}$/;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** The hsv of a hex, keeping `hue` while the colour is grey (s or v is 0), so the hue handle does not jump. */
const toHsv = (hex: string, hue: number): Hsv => {
  const c = hexToHsv(hex);
  return c.s === 0 || c.v === 0 ? { ...c, h: hue } : c;
};

/**
 * A drag-and-tap area: pointer events with capture; `onMove` runs live with the position (0–1 in x and y),
 * `onEnd` on release. touch-action: none keeps the sheet from scrolling while dragging.
 */
function DragArea({ onMove, onEnd, className, style, children, ...aria }: {
  onMove: (x: number, y: number) => void;
  onEnd: () => void;
  className: string;
  style: CSSProperties;
  children: ReactNode;
  onKeyDown: (e: KeyboardEvent) => void;
  "aria-label": string;
  "aria-valuetext": string;
  "aria-valuenow": number;
  "aria-valuemin": number;
  "aria-valuemax": number;
}) {
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onMove(clamp01((e.clientX - r.left) / r.width), clamp01((e.clientY - r.top) / r.height));
  };
  return (
    <div
      role="slider"
      tabIndex={0}
      {...aria}
      className={`relative cursor-pointer select-none ${className}`}
      style={{ ...style, touchAction: "none" }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        at(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture?.(e.pointerId)) at(e);
      }}
      onPointerUp={onEnd}
      onPointerCancel={onEnd}
    >
      {children}
    </div>
  );
}

const Handle = ({ left, top, color }: { left: string; top: string; color: string }) => (
  <span
    className="absolute block rounded-full pointer-events-none"
    style={{ left, top, width: 28, height: 28, transform: "translate(-50%, -50%)", background: color, border: "3px solid #fff", boxShadow: "0 1px 6px rgba(0,0,0,0.55)" }}
  />
);

/** The editor of "Własny" (ADR 033); a colour applies and is stored at once (while dragging the palette it shows live and is stored on release). */
function CustomThemeEditor({ onChanged }: { onChanged: () => void }) {
  const [settings, setSettings] = useState(loadCustomTheme);
  const [hsv, setHsv] = useState(() => toHsv(settings.accent, 0));
  const [hexText, setHexText] = useState(settings.accent);
  const change = (patch: Partial<CustomThemeSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    // The mode belongs to the switch above and may have changed since the editor opened.
    saveCustomTheme({ ...next, mode: loadCustomTheme().mode });
    onChanged();
  };
  /** A colour from the palette: shown at once, stored when `store` (release, tap or key). */
  const pickHsv = (next: Hsv, store: boolean) => {
    const accent = hsvToHex(next.h, next.s, next.v);
    setHsv(next);
    setHexText(accent);
    if (store) change({ accent });
    else setSettings({ ...settings, accent });
  };
  const pickHex = (hex: string) => {
    const accent = hex.toUpperCase();
    setHsv(toHsv(accent, hsv.h));
    setHexText(accent);
    change({ accent });
  };
  const store = () => change({ accent: settings.accent });
  const hueColor = hsvToHex(hsv.h, 1, 1);
  const nudge = (e: KeyboardEvent, keys: Partial<Record<string, Partial<Hsv>>>) => {
    const d = keys[e.key];
    if (!d) return;
    e.preventDefault();
    pickHsv({ h: (hsv.h + (d.h ?? 0) + 360) % 360, s: clamp01(hsv.s + (d.s ?? 0)), v: clamp01(hsv.v + (d.v ?? 0)) }, true);
  };
  return (
    <div data-testid="custom-theme" className="flex flex-col gap-3">
      <div className="flex flex-col gap-3">
        <DragArea
          aria-label="Paleta kolorów"
          aria-valuetext={settings.accent}
          aria-valuenow={Math.round(hsv.s * 100)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="rounded-xl"
          style={{
            height: 160,
            background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent), ${hueColor}`,
          }}
          onMove={(x, y) => pickHsv({ h: hsv.h, s: x, v: 1 - y }, false)}
          onEnd={store}
          onKeyDown={(e) => nudge(e, { ArrowLeft: { s: -0.05 }, ArrowRight: { s: 0.05 }, ArrowUp: { v: 0.05 }, ArrowDown: { v: -0.05 } })}
        >
          <Handle left={`${hsv.s * 100}%`} top={`${(1 - hsv.v) * 100}%`} color={settings.accent} />
        </DragArea>
        <DragArea
          aria-label="Odcień"
          aria-valuetext={`${Math.round(hsv.h)}°`}
          aria-valuenow={Math.round(hsv.h)}
          aria-valuemin={0}
          aria-valuemax={360}
          className="rounded-full mx-3.5"
          style={{ height: 28, background: "linear-gradient(to right, #f00, #ff0, #0f0, #0ff, #00f, #f0f, #f00)" }}
          // ponytail: 359.9 keeps the right end red without wrapping the handle back to the left
          onMove={(x) => pickHsv({ ...hsv, h: x * 359.9 }, false)}
          onEnd={store}
          onKeyDown={(e) => nudge(e, { ArrowLeft: { h: -5 }, ArrowRight: { h: 5 } })}
        >
          <Handle left={`${(hsv.h / 360) * 100}%`} top="50%" color={hueColor} />
        </DragArea>
        <div className="flex items-center gap-3">
          <span className="shrink-0 w-11 h-11 rounded-xl block" style={{ background: settings.accent, border: "1px solid var(--gg-border-med)" }} />
          <input
            aria-label="Kod koloru"
            value={hexText}
            maxLength={7}
            spellCheck={false}
            autoCapitalize="characters"
            onChange={(e) => {
              setHexText(e.target.value);
              if (HEX_INPUT.test(e.target.value)) pickHex(e.target.value.startsWith("#") ? e.target.value : `#${e.target.value}`);
            }}
            onBlur={() => setHexText(settings.accent)}
            className="min-w-0 flex-1 h-11 px-3 rounded-xl font-mono text-[15px] uppercase"
            style={{ background: "var(--gg-surface3)", color: "var(--gg-text)", border: "1px solid var(--gg-border-med)" }}
          />
        </div>
        <div>
          <div className="text-[12px] font-bold mb-1" style={{ color: "var(--gg-text-sub)" }}>Szybki wybór</div>
          <div role="group" aria-label="Szybki wybór" className="flex flex-wrap">
            {CUSTOM_ACCENTS.map((a) => (
              <button
                key={a.hex}
                aria-label={a.label}
                aria-pressed={settings.accent === a.hex}
                onClick={() => pickHex(a.hex)}
                className="w-9 h-9 flex items-center justify-center border-none bg-transparent cursor-pointer p-0"
              >
                <span
                  className="w-6 h-6 rounded-full block"
                  style={{
                    background: a.hex,
                    outline: settings.accent === a.hex ? "2px solid var(--gg-text)" : "none",
                    outlineOffset: 2,
                  }}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
      <button
        role="switch"
        aria-checked={settings.tinted}
        onClick={() => change({ tinted: !settings.tinted })}
        className="w-full flex items-center justify-between gap-3 min-h-11 py-2 border-none bg-transparent cursor-pointer text-left"
      >
        <span className="text-[13px] font-bold" style={{ color: "var(--gg-text)" }}>Tło w kolorze akcentu</span>
        <span
          className="shrink-0 w-10 h-6 rounded-full p-0.5 flex transition-colors"
          style={{ background: settings.tinted ? "var(--gg-btn-bg)" : "var(--gg-surface3)", justifyContent: settings.tinted ? "flex-end" : "flex-start" }}
        >
          <span className="w-5 h-5 rounded-full block" style={{ background: settings.tinted ? "var(--gg-on-accent)" : "var(--gg-text-muted)" }} />
        </span>
      </button>
    </div>
  );
}

interface ThemePickerProps {
  theme: Theme;
  setTheme: (t: Theme) => void;
  followSystem: boolean;
  setFollowSystem: (on: boolean) => void;
  onClose: () => void;
}

/**
 * "Wybierz motyw" (ADR 092): every theme on one screen under a live piece of a workout. "Ciemny | Jasny | Jak telefon"
 * picks the variant for all of them; a tap applies at once and the window stays open. "Własny" opens its editor.
 */
export function ThemePicker({ theme, setTheme, followSystem, setFollowSystem, onClose }: ThemePickerProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [editing, setEditing] = useState(false);
  const back = () => setEditing(false);
  useDialogBehavior(panelRef, true, editing ? back : onClose);
  useBackLayer(editing, back, "dialog");
  const mode: ThemeMode = isDarkTheme(theme) ? "dark" : "light";
  const pickMode = (m: ThemeMode | "system") => {
    setFollowSystem(m === "system");
    if (m !== "system") setTheme(switchMode(theme, m));
  };
  const grid = (families: readonly ThemeFamily[]) => (
    <div className="grid grid-cols-4 gap-3">
      {families.map((f) => (
        <Swatch key={f[mode].id} id={f[mode].id} label={f[mode].label} active={theme === f[mode].id} onPick={() => setTheme(f[mode].id)} />
      ))}
    </div>
  );
  // In a portal above the bottom bar. The window fits the visible screen (dynamic viewport minus the safe areas); only
  // the themes scroll, the preview and the header stay in view.
  return createPortal(
    <div className="fixed inset-0 z-50" onClick={onClose} style={{ background: "var(--gg-bg)" }}>
      <div
        ref={panelRef}
        tabIndex={-1}
        data-testid="theme-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-sheet-title"
        className="outline-none w-full max-w-2xl mx-auto flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{ height: "100dvh", paddingTop: "calc(env(safe-area-inset-top, 0px) + 12px)" }}
      >
        <div className="shrink-0 px-4 pb-3">
          <LivePreview />
        </div>
        <div
          className="min-h-0 flex-1 flex flex-col"
          style={{ background: "var(--gg-surface)", borderRadius: "24px 24px 0 0", border: "1px solid var(--gg-border-med)", borderBottom: "none" }}
        >
          <div className="shrink-0 px-5 pt-2 pb-2 flex items-center justify-between gap-2">
            {editing && (
              <button type="button" onClick={back} aria-label="Wróć do motywów" className="w-11 h-11 -ml-3 shrink-0 flex items-center justify-center bg-transparent border-none cursor-pointer" style={{ color: "var(--gg-text-sub)" }}>
                <svg className="gg-icon" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
            )}
            <h3 id="theme-sheet-title" className="m-0 flex-1 min-w-0 font-barlow font-extrabold truncate" style={{ fontSize: 20, color: "var(--gg-text)" }}>
              {editing ? "Własny motyw" : "Wybierz motyw"}
            </h3>
            <button type="button" onClick={onClose} className="shrink-0 min-h-11 px-2 -mr-2 text-[16px] font-bold bg-transparent border-none cursor-pointer" style={{ color: "var(--gg-a2)" }}>
              Gotowe
            </button>
          </div>
          <div
            data-testid="theme-sheet-scroll"
            className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden flex flex-col gap-4 px-5 pt-1"
            style={{ overscrollBehavior: "contain", paddingBottom: "max(20px, env(safe-area-inset-bottom, 0px))" }}
          >
            <div role="group" aria-label="Wariant motywu" className="gg-tabs gg-tabs-quiet flex shrink-0">
              {MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={(followSystem ? "system" : mode) === m.id}
                  onClick={() => pickMode(m.id)}
                  className="gg-tab flex-1 min-h-11 px-1 text-[13px] font-bold cursor-pointer transition-all whitespace-nowrap"
                >
                  {m.label}
                </button>
              ))}
            </div>
            {editing ? (
              <CustomThemeEditor onChanged={() => setTheme("custom")} />
            ) : (
              <>
                {grid(CLASSIC_THEMES)}
                <section>
                  <h4 className="m-0 mb-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>Spokojne</h4>
                  {grid(CALM_THEMES)}
                </section>
                <section>
                  <h4 className="m-0 mb-2 text-[13px] font-bold" style={{ color: "var(--gg-text-sub)" }}>Crazy themes</h4>
                  {grid(CRAZY_THEMES)}
                </section>
                <button
                  type="button"
                  data-testid="theme-custom"
                  aria-pressed={theme === "custom"}
                  onClick={() => {
                    switchMode("custom", mode);
                    setTheme("custom");
                    setEditing(true);
                  }}
                  className="gg-row shrink-0 w-full min-h-16 px-3.5 py-2 rounded-2xl flex items-center gap-3 text-left border-none cursor-pointer"
                  style={{ background: "var(--gg-surface2)", outline: theme === "custom" ? "2px solid var(--gg-a1)" : undefined, outlineOffset: 2 }}
                >
                  <span className="w-9 h-9 shrink-0 rounded-full block" style={{ background: loadCustomTheme().accent, border: "1px solid var(--gg-border-strong)" }} />
                  <span className="flex-1 min-w-0">
                    <span className="block text-[15px] font-bold" style={{ color: "var(--gg-text)" }}>Własny</span>
                    <span className="block text-[13px]" style={{ color: "var(--gg-text-sub)" }}>Paleta, kod koloru, tło w kolorze akcentu</span>
                  </span>
                  <RowChevron />
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}
