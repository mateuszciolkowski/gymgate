import { createElement, useSyncExternalStore, type CSSProperties, type ReactElement } from "react";
import iconSets from "../../../../shared/icons/iconSets.json";
import type { IconSet } from "@/hooks/useTheme";

export type IconId = "home" | "workouts" | "plans" | "stats" | "menu" | "plus" | "edit" | "chevronLeft" | "chevronRight" | "close";

interface SetIcon {
  nodes: [string, Record<string, string | number>][];
  fill?: boolean;
  stroke?: number;
  cap?: string;
  join?: string;
}
const SETS = iconSets as unknown as Record<string, Record<string, SetIcon>>;

const html = () => document.documentElement;
const subscribe = (onChange: () => void) => {
  const observer = new MutationObserver(onChange);
  observer.observe(html(), { attributes: true, attributeFilter: ["data-icon-set"] });
  return () => observer.disconnect();
};
/** The current theme's set, from `data-icon-set` on <html> (mirrored by useTheme). */
const useIconSet = () => useSyncExternalStore(subscribe, () => html().dataset.iconSet || "default");

interface ThemedIconProps {
  id: IconId;
  size: number;
  /** The default-set icon, drawn when the set is `default` or lacks the id. */
  children: ReactElement;
  /** A set other than the current theme's (theme previews). */
  set?: IconSet;
  className?: string;
  style?: CSSProperties;
}

/**
 * An app icon in the theme's icon set. A set icon carries its own stroke, so the theme's --gg-icon-stroke override
 * (index.css) skips it (`gg-iconset`). Under 16px the faint layers (opacity < 0.5: duotone discs, sketch shadows)
 * are dropped, as they only blur a small icon.
 */
export function ThemedIcon({ id, size, children, set, className = "", style }: ThemedIconProps) {
  const current = useIconSet();
  const icon = SETS[set ?? current]?.[id];
  if (!icon) return children;
  const fill = !!icon.fill;
  const nodes = size < 16 ? icon.nodes.filter(([, a]) => !(Number(a.opacity ?? 1) < 0.5)) : icon.nodes;
  return (
    <svg
      className={`gg-iconset ${className}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      strokeWidth={icon.stroke ?? (fill ? 0 : 2)}
      strokeLinecap={(icon.cap ?? "butt") as "butt"}
      strokeLinejoin={(icon.join ?? "miter") as "miter"}
      style={style}
      aria-hidden="true"
      data-icon={id}
    >
      {nodes.map(([tag, { fill: f, tone, fillRule, ...geo }], i) => {
        const c = tone === "accent" ? "var(--gg-a1)" : "currentColor";
        return createElement(tag, {
          key: i,
          ...geo,
          fill: f === "current" ? c : f === "none" ? "none" : fill ? c : "none",
          stroke: fill ? undefined : c,
          fillRule,
        });
      })}
    </svg>
  );
}
