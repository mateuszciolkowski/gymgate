import { setWorkerUrl, type Map as MapLibre, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";

setWorkerUrl(workerUrl);

// OpenFreeMap: OpenStreetMap tiles without a key or cookies (ADR 019). MapLibre shows the required attribution itself.
const STYLE = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;
// The style labels places in English; "name" is the local name.
const localNames = (style: StyleSpecification) => JSON.parse(JSON.stringify(style).replaceAll('"name_en"', '"name"')) as StyleSpecification;
export const POLAND = { center: [19.2, 52.1] as [number, number], zoom: 5 };

export const cssColor = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Is the app's surface dark? Themes are CSS variables, so the background decides the map style. */
export function isDarkTheme(): boolean {
  const canvas = document.createElement("canvas").getContext("2d");
  if (!canvas) return true;
  canvas.fillStyle = cssColor("--gg-bg") || "#000";
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
  return r + g + b < 382;
}

export const applyStyle = (map: MapLibre) => map.setStyle(STYLE(isDarkTheme()), { transformStyle: (_, next) => localNames(next) });
