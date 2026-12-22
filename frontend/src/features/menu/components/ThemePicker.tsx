import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useDialogBehavior } from "@/hooks/useDialogBehavior";
import { applyBand, customThemeVars, iconSetFor, loadCustomTheme, saveCustomTheme, themeClasses, type Theme } from "@/hooks/useTheme";
import { CUSTOM_ACCENTS, hexToHsv, hsvToHex, type CustomThemeSettings } from "@/utils/customTheme";
import { CALM_THEMES, CRAZY_THEMES, THEMES, type PairedThemeOption, type ThemeOption } from "./themeOptions";
import { ThemedIcon } from "@/components/icons/ThemedIcon";
import { NavTabIcon } from "@/components/navigation/BottomNavigation";

/** A tiny training screen. The theme class on the wrapper gives it that theme's own tokens. */
function ThemePreview({ id, style }: { id: Theme; style?: CSSProperties }) {
  // A theme with two variants also shows its shape: display font, radii, card border, shadow, band, texture (ADR 032, 082).
  const shaped = id.includes("-");
  return (
    <div
      ref={shaped ? (el) => { if (el) applyBand(el); } : undefined}
      className={`${themeClasses(id)}${shaped ? " gg-texture" : ""} flex flex-col gap-1.5 p-2.5`}
      style={{ ...style, background: "var(--gg-bg)" }}
      aria-hidden="true"
    >
      {shaped ? (
        <div className="font-barlow text-label leading-none" style={{ color: "var(--gg-text)", textTransform: "var(--gg-display-transform)" }}>
          Trening 120
        </div>
      ) : (
        <div className="h-1.5 w-1/2 rounded-full" style={{ background: "var(--gg-text)" }} />
      )}
      <div
        className={`${shaped ? "gg-band " : ""}flex items-center justify-between rounded-lg p-2`}
        style={{
          background: "var(--gg-surface)",
          border: "1px solid var(--gg-border)",
          ...(shaped && { borderRadius: "var(--gg-radius-md)", borderWidth: "var(--gg-card-border-width)", boxShadow: "var(--gg-card-shadow)" }),
        }}
      >
        <div className="h-1 w-2/5 rounded-full" style={{ background: "var(--gg-text-muted)" }} />
        <div className="h-1.5 w-1/5 rounded-full" style={{ background: "var(--gg-a2)" }} />
      </div>
      <div
        className="h-4 rounded-md flex items-center justify-center"
        style={{ background: "var(--gg-btn-bg)", ...(shaped && { borderRadius: "var(--gg-radius-md)" }) }}
      >
        <div className="h-1 w-1/3 rounded-full" style={{ background: "var(--gg-on-accent)" }} />
      </div>
      {/* The theme's tab bar icons, the first one active. */}
      <div data-testid="theme-preview-icons" className="flex justify-around pt-0.5">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="flex" style={{ color: i === 0 ? "var(--gg-a2)" : "var(--gg-text-muted)" }}>
            <NavTabIcon index={i} active={i === 0} size={16} set={iconSetFor(id)} />
          </span>
        ))}
      </div>
    </div>
  );
}

function ThemeCard({ option, active, onPick }: { option: ThemeOption; active: boolean; onPick: () => void }) {
  return (
    <button
      onClick={onPick}
      aria-pressed={active}
      className="p-0 text-left rounded-2xl overflow-hidden cursor-pointer transition-transform active:scale-[0.98]"
      style={{
        background: "var(--gg-surface2)",
        border: "1px solid var(--gg-border-med)",
        outline: active ? "2px solid var(--gg-a1)" : "none",
        outlineOffset: 2,
      }}
    >
      <ThemePreview id={option.id} />
      <div className="px-3 py-2.5">
        <div className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>{option.label}</div>
        <div className="text-[12px]" style={{ color: "var(--gg-text-muted)" }}>{option.desc}</div>
      </div>
    </button>
  );
}

const VARIANTS = [
  { mode: "dark", label: "Ciemny" },
  { mode: "light", label: "Jasny" },
] as const;

/** A calm or crazy theme: the card picks the variant on its "Ciemny | Jasny" switch; the switch picks it at once. */
function PairedThemeCard({ kind, option, theme, onPick }: { kind: "calm" | "crazy"; option: PairedThemeOption; theme: Theme; onPick: (t: Theme, close: boolean) => void }) {
  const activeMode = theme.startsWith(`${option.base}-`) ? (theme.endsWith("-dark") ? "dark" : "light") : null;
  const [mode, setMode] = useState<"dark" | "light">(activeMode ?? option.first);
  const id = `${option.base}-${mode}` as Theme;
  return (
    <div
      data-testid={`${kind}-theme-${option.base}`}
      className="rounded-2xl overflow-hidden"
      style={{
        background: "var(--gg-surface2)",
        border: "1px solid var(--gg-border-med)",
        outline: activeMode ? "2px solid var(--gg-a1)" : "none",
        outlineOffset: 2,
      }}
    >
      <button
        onClick={() => onPick(id, true)}
        aria-pressed={activeMode !== null}
        className="w-full p-0 text-left border-none bg-transparent cursor-pointer block transition-transform active:scale-[0.98]"
      >
        <ThemePreview id={id} />
        <div className="px-3 pt-2.5">
          <div className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>{option.label}</div>
          <div className="text-[12px]" style={{ color: "var(--gg-text-muted)" }}>{option.desc}</div>
        </div>
      </button>
      <div role="group" aria-label={`${option.label}: wariant`} className="flex gap-1 m-3 mt-2 p-0.5 rounded-lg" style={{ background: "var(--gg-surface3)" }}>
        {VARIANTS.map((v) => (
          <button
            key={v.mode}
            aria-pressed={mode === v.mode}
            onClick={() => {
              setMode(v.mode);
              onPick(`${option.base}-${v.mode}` as Theme, false);
            }}
            className="flex-1 min-h-8 text-label font-bold border-none cursor-pointer rounded-md"
            style={
              mode === v.mode
                ? { background: "var(--gg-btn-bg)", color: "var(--gg-on-accent)" }
                : { background: "transparent", color: "var(--gg-text-sub)" }
            }
          >
            {v.label}
          </button>
        ))}
      </div>
    </div>
  );
}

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

/** "Własny" (ADR 033): a preview in the derived colours and the editor; a colour applies and is stored at once
 * (while dragging the palette it shows live and is stored on release). */
function CustomThemeCard({ theme, onPick }: { theme: Theme; onPick: (close: boolean) => void }) {
  const [settings, setSettings] = useState(loadCustomTheme);
  const [hsv, setHsv] = useState(() => toHsv(settings.accent, 0));
  const [hexText, setHexText] = useState(settings.accent);
  const active = theme === "custom";
  const change = (patch: Partial<CustomThemeSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveCustomTheme(next);
    onPick(false);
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
    <div
      data-testid="custom-theme"
      className="rounded-2xl overflow-hidden"
      style={{
        background: "var(--gg-surface2)",
        border: `1px solid ${active ? settings.accent : "var(--gg-border-med)"}`,
        outline: active ? `2px solid ${settings.accent}` : "none",
        outlineOffset: 2,
      }}
    >
      <button
        onClick={() => {
          saveCustomTheme(settings);
          onPick(true);
        }}
        aria-pressed={active}
        className="w-full p-0 text-left border-none bg-transparent cursor-pointer block transition-transform active:scale-[0.98]"
      >
        <ThemePreview id="custom" style={customThemeVars(settings) as CSSProperties} />
        <div className="px-3 pt-2.5">
          <div className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>Własny</div>
          <div className="text-[12px]" style={{ color: "var(--gg-text-muted)" }}>Twój kolor akcentu</div>
        </div>
      </button>
      <div className="flex flex-col gap-3 p-3">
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
      <div role="group" aria-label="Własny: wariant" className="flex gap-1 mx-3 p-0.5 rounded-lg" style={{ background: "var(--gg-surface3)" }}>
        {VARIANTS.map((v) => (
          <button
            key={v.mode}
            aria-pressed={settings.mode === v.mode}
            onClick={() => change({ mode: v.mode })}
            className="flex-1 min-h-8 text-label font-bold border-none cursor-pointer rounded-md"
            style={
              settings.mode === v.mode
                ? { background: "var(--gg-btn-bg)", color: "var(--gg-on-accent)" }
                : { background: "transparent", color: "var(--gg-text-sub)" }
            }
          >
            {v.label}
          </button>
        ))}
      </div>
      <button
        role="switch"
        aria-checked={settings.tinted}
        onClick={() => change({ tinted: !settings.tinted })}
        className="w-full flex items-center justify-between gap-3 px-3 py-3 border-none bg-transparent cursor-pointer text-left"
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

export function ThemePicker({ theme, setTheme, onClose }: { theme: Theme; setTheme: (t: Theme) => void; onClose: () => void }) {
  const panelRef = useRef<HTMLDivElement>(null);
  useDialogBehavior(panelRef, true, onClose);
  // In a portal above the bottom bar, so the last themes are not hidden under it. The sheet fits the visible
  // screen (dynamic viewport minus the safe areas); only its content scrolls, the header stays in reach.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end"
      onClick={onClose}
      style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        data-testid="theme-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="theme-sheet-title"
        className="outline-none w-full max-w-2xl mx-auto flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--gg-surface)",
          borderRadius: "28px 28px 0 0",
          border: "1px solid var(--gg-border-med)",
          borderBottom: "none",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.5)",
          maxHeight: "calc(100dvh - env(safe-area-inset-top, 0px) - 16px)",
        }}
      >
        <div className="shrink-0 px-5 pt-3 pb-3" style={{ paddingLeft: "max(20px, env(safe-area-inset-left, 0px))", paddingRight: "max(12px, env(safe-area-inset-right, 0px))" }}>
          <div className="mx-auto mb-3" style={{ width: 40, height: 4, borderRadius: 2, background: "var(--gg-surface3)" }} />
          <div className="flex items-center justify-between gap-3">
            <h3 id="theme-sheet-title" className="font-barlow font-extrabold" style={{ fontSize: 20, color: "var(--gg-text)" }}>
              Wybierz motyw
            </h3>
            <button
              onClick={onClose}
              aria-label="Zamknij"
              className="shrink-0 w-11 h-11 flex items-center justify-center rounded-full border-none cursor-pointer"
              style={{ background: "var(--gg-surface2)", color: "var(--gg-text-sub)" }}
            >
              <ThemedIcon id="close" size={18}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </ThemedIcon>
            </button>
          </div>
        </div>
        <div
          data-testid="theme-sheet-scroll"
          className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden"
          style={{
            overscrollBehavior: "contain",
            padding: "4px 20px",
            paddingLeft: "max(20px, env(safe-area-inset-left, 0px))",
            paddingRight: "max(20px, env(safe-area-inset-right, 0px))",
            paddingBottom: "max(28px, env(safe-area-inset-bottom, 0px))",
          }}
        >
          <div className="mb-5">
            <CustomThemeCard
              theme={theme}
              onPick={(close) => {
                setTheme("custom");
                if (close) onClose();
              }}
            />
          </div>
          <section className="mb-5">
            <h4 className="text-[12px] font-bold mb-2.5" style={{ color: "var(--gg-text-sub)" }}>Spokojne</h4>
            <div className="grid grid-cols-2 gap-3">
              {CALM_THEMES.map((c) => (
                <PairedThemeCard
                  kind="calm"
                  key={c.base}
                  option={c}
                  theme={theme}
                  onPick={(t, close) => {
                    setTheme(t);
                    if (close) onClose();
                  }}
                />
              ))}
            </div>
          </section>
          {[true, false].map((isDark) => (
            <section key={String(isDark)} className="mb-5">
              <h4 className="text-[12px] font-bold mb-2.5" style={{ color: "var(--gg-text-sub)" }}>{isDark ? "Ciemne" : "Jasne"}</h4>
              <div className="grid grid-cols-2 gap-3">
                {THEMES.filter((t) => t.isDark === isDark).map((t) => (
                  <ThemeCard
                    key={t.id}
                    option={t}
                    active={theme === t.id}
                    onPick={() => {
                      setTheme(t.id);
                      onClose();
                    }}
                  />
                ))}
              </div>
            </section>
          ))}
          <section>
            <h4 className="text-[12px] font-bold mb-2.5" style={{ color: "var(--gg-text-sub)" }}>Crazy themes</h4>
            <div className="grid grid-cols-2 gap-3">
              {CRAZY_THEMES.map((c) => (
                <PairedThemeCard
                  kind="crazy"
                  key={c.base}
                  option={c}
                  theme={theme}
                  onPick={(t, close) => {
                    setTheme(t);
                    if (close) onClose();
                  }}
                />
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>,
    document.body,
  );
}
