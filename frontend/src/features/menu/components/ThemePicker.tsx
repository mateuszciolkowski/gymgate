import { useState } from "react";
import type { Theme } from "@/hooks/useTheme";
import { DARK_THEMES, LIGHT_THEMES, THEMES } from "./themeOptions";

function ThemeButtonList({
  themes,
  theme,
  onPick,
}: {
  themes: typeof THEMES;
  theme: Theme;
  onPick: (t: Theme) => void;
}) {
  return (
    <div className="flex flex-col gap-2.5">
      {themes.map((t) => {
        const isActive = theme === t.id;
        return (
          <button
            key={t.id}
            onClick={() => onPick(t.id)}
            className="flex items-center gap-3.5 w-full text-left rounded-2xl transition-all border-none cursor-pointer"
            style={{
              padding: "12px 14px",
              background: isActive ? "var(--gg-surface2)" : "transparent",
              border: isActive ? "1.5px solid var(--gg-a1)" : "1px solid var(--gg-border)",
            }}
          >
            {/* Palette preview */}
            <div
              className="w-12 h-10 rounded-xl relative overflow-hidden flex-shrink-0"
              style={{ background: t.bg, border: "1px solid rgba(255,255,255,0.1)" }}
            >
              <div
                className="w-full h-full"
                style={{ background: t.accent, margin: "4px 4px 0 4px", borderRadius: "4px 4px 0 0" }}
              />
              <div className="absolute bottom-1.5 left-1.5 flex gap-1">
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: t.dot1 }} />
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: t.dot2 }} />
              </div>
            </div>

            <div className="flex-1 text-left">
              <div className="text-[14px] font-bold" style={{ color: "var(--gg-text)" }}>
                {t.label}
              </div>
              <div className="text-[11px] mt-0.5" style={{ color: "var(--gg-text-muted)" }}>
                {t.desc}
              </div>
            </div>

            {isActive && (
              <div
                className="flex items-center justify-center flex-shrink-0 rounded-full"
                style={{ width: 22, height: 22, background: "var(--gg-a1)" }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function ThemePicker({ theme, setTheme, onClose }: { theme: Theme; setTheme: (t: Theme) => void; onClose: () => void }) {
  const [tab, setTab] = useState<"dark" | "light">(
    THEMES.find((t) => t.id === theme)?.isDark === false ? "light" : "dark",
  );

  const handlePick = (id: Theme) => {
    setTheme(id);
    onClose();
  };

  return (
    <div
      className="absolute inset-0 z-50 flex items-end"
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
          maxHeight: "80vh",
          overflowY: "auto",
        }}
      >
        {/* Handle */}
        <div
          className="mx-auto mb-5"
          style={{ width: 40, height: 4, borderRadius: 2, background: "var(--gg-surface3)" }}
        />
        <h3
          className="font-barlow font-extrabold mb-4"
          style={{ fontSize: 20, color: "var(--gg-text)" }}
        >
          Wybierz motyw kolorystyczny
        </h3>

        {/* Dark / Light tabs */}
        <div
          className="grid grid-cols-2 gap-1 mb-4 p-1 rounded-2xl"
          style={{ background: "var(--gg-surface2)" }}
        >
          {(["dark", "light"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className="py-2 rounded-xl text-[13px] font-bold cursor-pointer border-none transition-all"
              style={{
                background: tab === t ? "var(--gg-surface)" : "transparent",
                color: tab === t ? "var(--gg-text)" : "var(--gg-text-muted)",
                boxShadow: tab === t ? "var(--gg-shadow)" : "none",
              }}
            >
              {t === "dark" ? "Ciemne" : "Jasne"}
            </button>
          ))}
        </div>

        <ThemeButtonList
          themes={tab === "dark" ? DARK_THEMES : LIGHT_THEMES}
          theme={theme}
          onPick={handlePick}
        />
      </div>
    </div>
  );
}
