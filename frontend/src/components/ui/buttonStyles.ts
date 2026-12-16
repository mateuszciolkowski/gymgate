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
        background: loading ? "var(--gg-surface3)" : "var(--gg-btn-bg)",
        color: "var(--gg-on-accent)",
        // Theme button tokens (ADR 032): 0px / none by default, so the classic themes keep a flat button.
        border: "var(--gg-btn-border-width) solid var(--gg-text)",
        boxShadow: "var(--gg-btn-shadow)",
      };
  }
}
