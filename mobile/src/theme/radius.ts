/**
 * Radius tokens (#174): the only corner radii of controls and cards.
 * Same values as the `:root` `--gg-radius-*` in frontend/src/index.css. A theme can override sm/md/lg (ADR 032):
 * buttons and cards read `theme.radii`; these are the classic defaults.
 */
export const radius = { sm: 8, md: 12, lg: 16, full: 999 } as const;
