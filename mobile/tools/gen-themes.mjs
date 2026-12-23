// Generates src/theme/themes.generated.ts from the theme blocks of frontend/src/index.css (the PWA is the source).
//
// Usage:  node tools/gen-themes.mjs           write the file
//         node tools/gen-themes.mjs --check   exit 1 if the committed file is stale
//
// CSS -> React Native conversion rules
//  1. Plain hex / rgba() colours are copied verbatim (React Native understands both); `var(--gg-x)` takes the
//     theme's own value of --gg-x.
//  2. `box-shadow: a, b` (--gg-shadow, --gg-shadow-elevated) becomes an array of RN `boxShadow` objects
//     { offsetX, offsetY, blurRadius, spreadRadius, color }; `none` becomes an empty array.
//  3. `backdrop-filter: blur()` has no token: the blur itself is rendered with expo-blur by the
//     components; `colors.navBg` is the translucent tint placed on top of it.
//  4. The default theme is the `:root, .dark` block; every other theme is a `.<name>` block (hyphens allowed).
//  5. Shape tokens (ADR 032) default to the bare `:root` block; a theme block overrides them. `--gg-band` becomes three
//     colours or null, `--gg-texture-dot` a colour or null, px values numbers, font names lose their quotes.
//  6. Style tokens (icons, buttons, bottom bar, tabs) default to `:root` too. `--gg-icon-stroke: auto` becomes null (each
//     icon keeps its own width); `--gg-btn-radius` left at its default `var(--gg-radius-md)` becomes null (the button
//     keeps its per-size radius); `--gg-btn-tracking` stays in em (multiply by the font size); an `inset` shadow gets
//     `inset: true`.
//  7. `--gg-icon-set` becomes `iconSet`. The drawings themselves (shared/icons/iconSets.json) are copied into
//     src/ui/iconSets.generated.ts: Metro only bundles files under mobile/, so the app cannot import shared/ at run time.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const SRC = join(root, "../frontend/src/index.css");
const OUT = join(root, "src/theme/themes.generated.ts");
const ICONS_SRC = join(root, "../shared/icons/iconSets.json");
const ICONS_OUT = join(root, "src/ui/iconSets.generated.ts");

const CALM = ["kreda", "las", "piernik", "fiord"];
const CRAZY = ["grafit", "bursztyn", "granat", "talerze"];
export const THEME_ORDER = [
  "dark",
  "steel",
  "ember",
  "violet",
  "light",
  "sky",
  "blossom",
  "ember-light",
  ...CALM.flatMap((n) => [`${n}-dark`, `${n}-light`]),
  ...CRAZY.flatMap((n) => [`${n}-dark`, `${n}-light`]),
];
const DARK = new Set(["dark", "steel", "ember", "violet"]);
const isDark = (name) => DARK.has(name) || name.endsWith("-dark");

const COLOR_TOKENS = {
  bg: "--gg-bg",
  surface: "--gg-surface",
  surface2: "--gg-surface2",
  surface3: "--gg-surface3",
  border: "--gg-border",
  borderMed: "--gg-border-med",
  borderStrong: "--gg-border-strong",
  text: "--gg-text",
  textSub: "--gg-text-sub",
  textMuted: "--gg-text-muted",
  a1: "--gg-a1",
  a2: "--gg-a2",
  btnBg: "--gg-btn-bg",
  btnHover: "--gg-btn-hover",
  onAccent: "--gg-on-accent",
  tagBg: "--gg-tag-bg",
  tagText: "--gg-tag-text",
  recordBg: "--gg-record-bg",
  recordText: "--gg-record-text",
  medal: "--gg-medal",
  medalBg: "--gg-medal-bg",
  navBg: "--gg-nav-bg",
  activeBorder: "--gg-active-border",
  onActive: "--gg-on-active",
  activeGlow: "--gg-active-glow",
  activeBg: "--gg-active-bg",
  error: "--gg-error",
  success: "--gg-success",
};

function parseShadow(css) {
  if (css === "none") return [];
  // "inset 0 -3px 0 rgba(...)" (only a single inset shadow is used)
  if (css.startsWith("inset ")) return parseShadow(css.slice(6)).map((s) => ({ ...s, inset: true }));
  // "0 1px 3px rgba(0, 0, 0, 0.4), 0 4px 12px rgba(0, 0, 0, 0.25)"
  const parts = css.split(/,(?![^(]*\))/).map((s) => s.trim());
  return parts.map((p) => {
    const m =
      /^(-?\d+(?:\.\d+)?)(?:px)?\s+(-?\d+(?:\.\d+)?)(?:px)?\s+(\d+(?:\.\d+)?)(?:px)?\s+(?:(-?\d+(?:\.\d+)?)(?:px)?\s+)?(rgba?\([^)]*\))$/.exec(
        p,
      );
    if (!m) throw new Error(`Cannot parse shadow "${p}"`);
    return {
      offsetX: Number(m[1]),
      offsetY: Number(m[2]),
      blurRadius: Number(m[3]),
      spreadRadius: Number(m[4] ?? 0),
      color: m[5],
    };
  });
}

function buildTheme(name, raw) {
  const t = raw;
  const get = (token) => {
    const v = t[token]?.replace(/^var\((--gg-[\w-]+)\)$/, (_, ref) => t[ref]);
    if (v === undefined) throw new Error(`Theme ${name} is missing ${token}`);
    return v;
  };
  const px = (token) => {
    const v = get(token);
    if (!/^\d+(\.\d+)?px$/.test(v)) throw new Error(`Theme ${name}: ${token} is not px: ${v}`);
    return Number.parseFloat(v);
  };
  const orNull = (token) => (get(token) === "none" ? null : get(token));
  const colors = {};
  for (const [key, token] of Object.entries(COLOR_TOKENS)) colors[key] = get(token);
  const band = orNull("--gg-band")?.split(/\s+/) ?? null;
  if (band && band.length !== 3) throw new Error(`Theme ${name}: --gg-band needs three colours`);
  return {
    name,
    isDark: isDark(name),
    colors,
    shadow: parseShadow(t["--gg-shadow"]),
    shadowElevated: parseShadow(t["--gg-shadow-elevated"]),
    cardShadow: parseShadow(get("--gg-card-shadow")),
    display: {
      family: get("--gg-font-display").replace(/^['"]|['"]$/g, ""),
      weight: Number(get("--gg-font-display-weight")),
      transform: get("--gg-display-transform"),
    },
    radii: { sm: px("--gg-radius-sm"), md: px("--gg-radius-md"), lg: px("--gg-radius-lg"), tile: px("--gg-radius-tile") },
    cardBorderWidth: px("--gg-card-border-width"),
    tileShape: { disc: get("--gg-tile-aspect") === "1", ring: parseShadow(get("--gg-tile-ring")) },
    tiles: [1, 2, 3].map((i) => ({
      bg: get(`--gg-tile${i}-bg`),
      fg: get(`--gg-tile${i}-fg`),
      label: get(`--gg-tile${i}-label`),
      own: get(`--gg-tile${i}-own`),
    })),
    band,
    textureDot: orNull("--gg-texture-dot"),
    icon: {
      stroke: get("--gg-icon-stroke") === "auto" ? null : Number(get("--gg-icon-stroke")),
      cap: get("--gg-icon-cap"),
      join: get("--gg-icon-join"),
    },
    button: {
      radius: t["--gg-btn-radius"] === "var(--gg-radius-md)" ? null : px("--gg-btn-radius"),
      transform: get("--gg-btn-transform"),
      tracking: Number.parseFloat(get("--gg-btn-tracking")),
      font: get("--gg-btn-font"),
      shadow: parseShadow(get("--gg-btn-shadow")),
      borderWidth: px("--gg-btn-border-width"),
    },
    nav: { style: get("--gg-nav-style"), indicator: get("--gg-nav-indicator") },
    tabs: get("--gg-tabs-style"),
    iconSet: get("--gg-icon-set"),
  };
}

export function generate() {
  const css = readFileSync(SRC, "utf8");
  const decls = (body) => Object.fromEntries([...body.matchAll(/(--gg-[\w-]+):\s*([^;]+);/g)].map((d) => [d[1], d[2].trim()]));
  const defaults = decls(/\n:root \{\n([^}]*)\}/.exec(css)?.[1] ?? "");
  const motywy = {};
  for (const m of css.matchAll(/\n(:root, \.dark|\.([a-z]+(?:-[a-z]+)*)) \{\n([^}]*)\}/g)) {
    const name = m[2] ?? "dark";
    if (!m[3].includes("--gg-bg:")) continue; // utility classes such as .screen-enter
    motywy[name] = { ...defaults, ...decls(m[3]) };
  }
  const names = Object.keys(motywy);
  if (names.length !== THEME_ORDER.length || !THEME_ORDER.every((n) => names.includes(n))) {
    throw new Error(`Expected themes ${THEME_ORDER.join(", ")}, got ${names.join(", ")}`);
  }
  const themes = Object.fromEntries(THEME_ORDER.map((n) => [n, buildTheme(n, motywy[n])]));
  return (
    "// GENERATED by tools/gen-themes.mjs from frontend/src/index.css. Do not edit; run `npm run gen:themes`.\n" +
    'import type { Theme } from "./types";\n\n' +
    `export const THEME_NAMES = ${JSON.stringify(THEME_ORDER)} as const;\n\n` +
    `export const themes = ${JSON.stringify(themes, null, 2)} as const satisfies Record<(typeof THEME_NAMES)[number], Theme>;\n`
  );
}

export function generateIconSets() {
  const sets = JSON.parse(readFileSync(ICONS_SRC, "utf8"));
  return (
    "// GENERATED by tools/gen-themes.mjs from shared/icons/iconSets.json. Do not edit; run `npm run gen:themes`.\n" +
    'import type { IconSets } from "./icons";\n\n' +
    `export const iconSets: IconSets = ${JSON.stringify(sets, null, 2)};\n`
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  for (const [file, out] of [
    [OUT, generate()],
    [ICONS_OUT, generateIconSets()],
  ]) {
    if (process.argv.includes("--check")) {
      let current = "";
      try {
        current = readFileSync(file, "utf8");
      } catch {
        /* missing */
      }
      if (current !== out) {
        console.error(`${file.slice(root.length + 1)} is stale. Run \`npm run gen:themes\`.`);
        process.exitCode = 1;
      }
    } else {
      writeFileSync(file, out);
    }
  }
}
