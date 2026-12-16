import { useState } from "react";
import { createPortal } from "react-dom";
import { applyBand, isCrazyTheme, themeClasses, type Theme } from "@/hooks/useTheme";
import { CRAZY_THEMES, THEMES, type CrazyThemeOption, type ThemeOption } from "./themeOptions";

/** A tiny training screen. The theme class on the wrapper gives it that theme's own tokens. */
function ThemePreview({ id }: { id: Theme }) {
  // A crazy theme also shows its shape: display font, radii, card border, shadow, band and texture (ADR 032).
  const crazy = isCrazyTheme(id);
  return (
    <div
      ref={crazy ? (el) => { if (el) applyBand(el); } : undefined}
      className={`${themeClasses(id)}${crazy ? " gg-texture" : ""} flex flex-col gap-1.5 p-2.5`}
      style={{ background: "var(--gg-bg)" }}
      aria-hidden="true"
    >
      {crazy ? (
        <div className="font-barlow text-label leading-none" style={{ color: "var(--gg-text)", textTransform: "var(--gg-display-transform)" }}>
          Trening 120
        </div>
      ) : (
        <div className="h-1.5 w-1/2 rounded-full" style={{ background: "var(--gg-text)" }} />
      )}
      <div
        className={`${crazy ? "gg-band " : ""}flex items-center justify-between rounded-lg p-2`}
        style={{
          background: "var(--gg-surface)",
          border: "1px solid var(--gg-border)",
          ...(crazy && { borderRadius: "var(--gg-radius-md)", borderWidth: "var(--gg-card-border-width)", boxShadow: "var(--gg-card-shadow)" }),
        }}
      >
        <div className="h-1 w-2/5 rounded-full" style={{ background: "var(--gg-text-muted)" }} />
        <div className="h-1.5 w-1/5 rounded-full" style={{ background: "var(--gg-a2)" }} />
      </div>
      <div
        className="h-4 rounded-md flex items-center justify-center"
        style={{ background: "var(--gg-btn-bg)", ...(crazy && { borderRadius: "var(--gg-radius-md)" }) }}
      >
        <div className="h-1 w-1/3 rounded-full" style={{ background: "var(--gg-on-accent)" }} />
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

/** A crazy theme: the card picks the variant on its "Ciemny | Jasny" switch; the switch picks it at once. */
function CrazyThemeCard({ option, theme, onPick }: { option: CrazyThemeOption; theme: Theme; onPick: (t: Theme, close: boolean) => void }) {
  const activeMode = theme.startsWith(`${option.base}-`) ? (theme.endsWith("-dark") ? "dark" : "light") : null;
  const [mode, setMode] = useState<"dark" | "light">(activeMode ?? option.first);
  const id = `${option.base}-${mode}` as Theme;
  return (
    <div
      data-testid={`crazy-theme-${option.base}`}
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

export function ThemePicker({ theme, setTheme, onClose }: { theme: Theme; setTheme: (t: Theme) => void; onClose: () => void }) {
  // In a portal above the bottom bar, so the last themes are not hidden under it.
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-end"
      onClick={onClose}
      style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
    >
      <div
        className="w-full max-w-2xl mx-auto"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: "var(--gg-surface)",
          borderRadius: "28px 28px 0 0",
          border: "1px solid var(--gg-border-med)",
          boxShadow: "0 -8px 40px rgba(0,0,0,0.5)",
          padding: "24px 20px",
          paddingBottom: "max(28px, env(safe-area-inset-bottom, 28px))",
          maxHeight: "88dvh",
          overflowY: "auto",
        }}
      >
        <div className="mx-auto mb-5" style={{ width: 40, height: 4, borderRadius: 2, background: "var(--gg-surface3)" }} />
        <h3 className="font-barlow font-extrabold mb-4" style={{ fontSize: 20, color: "var(--gg-text)" }}>
          Wybierz motyw
        </h3>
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
              <CrazyThemeCard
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
    </div>,
    document.body,
  );
}
