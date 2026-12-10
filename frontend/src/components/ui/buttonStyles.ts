import type { CSSProperties } from "react";

/** The four button variants shared by Button and IconButton; same look as mobile/src/ui/Button.tsx (#174). */
export type ButtonVariant = "primary" | "secondary" | "danger" | "ghost";

export function buttonVariantStyle(variant: ButtonVariant, loading = false): CSSProperties {
  switch (variant) {
    case "secondary":
      return {
        background: "var(--gg-surface2)",
        color: "var(--gg-text)",
        border: "1px solid var(--gg-border-med, var(--gg-border))",
        boxShadow: "0 1px 3px rgba(0, 0, 0, 0.2)",
      };
    case "danger":
      return {
        background: "rgba(239,68,68,0.12)",
        color: "var(--gg-error)",
        border: "1px solid rgba(239,68,68,0.3)",
        boxShadow: "none",
      };
    case "ghost":
      return {
        background: "transparent",
        color: "var(--gg-text-sub)",
        border: "none",
        boxShadow: "none",
      };
    case "primary":
    default:
      return {
        background: loading ? "var(--gg-surface3)" : "var(--gg-grad-btn)",
        color: "#ffffff",
        border: "1px solid rgba(255, 255, 255, 0.15)",
        boxShadow: loading ? "none" : "0 4px 22px var(--gg-glow, rgba(0,0,0,0.35))",
      };
  }
}
