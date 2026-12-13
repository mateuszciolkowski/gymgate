import { useEffect, useRef, useState, type ReactNode } from "react";
import { Map as MapLibre, Marker, NavigationControl, setWorkerUrl, type GeoJSONSource, type StyleSpecification } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import type { Gym } from "@/utils/gyms";
import type { Position } from "@/utils/gymNear";

setWorkerUrl(workerUrl);

// OpenFreeMap: OpenStreetMap tiles without a key or cookies (ADR 019). MapLibre shows the required attribution itself.
const STYLE = (dark: boolean) => `https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`;
// The style labels places in English; "name" is the local name.
const localNames = (style: StyleSpecification) => JSON.parse(JSON.stringify(style).replaceAll('"name_en"', '"name"')) as StyleSpecification;
const POLAND = { center: [19.2, 52.1] as [number, number], zoom: 5 };
const NEARBY_ZOOM = 13;

interface GymMapProps {
  gyms: Gym[];
  position: Position | null;
  onPick: (gym: Gym) => void;
  /** Shown instead of the map when it cannot be drawn. */
  fallback: ReactNode;
}

const cssColor = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Is the app's surface dark? Themes are CSS variables, so the background decides the map style. */
function isDarkTheme(): boolean {
  const canvas = document.createElement("canvas").getContext("2d");
  if (!canvas) return true;
  canvas.fillStyle = cssColor("--gg-bg") || "#000";
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b] = canvas.getImageData(0, 0, 1, 1).data;
  return r + g + b < 382;
}

const toGeoJson = (gyms: Gym[]) => ({
  type: "FeatureCollection" as const,
  features: gyms.flatMap((g) =>
    g.latitude == null || g.longitude == null
      ? []
      : [{ type: "Feature" as const, properties: { id: g.id, name: g.name }, geometry: { type: "Point" as const, coordinates: [g.longitude, g.latitude] } }],
  ),
});

/** Map of the gyms (#250): a tap on a group zooms in, a tap on a gym picks it. */
export default function GymMap({ gyms, position, onPick, fallback }: GymMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef({ gyms, onPick });
  useEffect(() => {
    latest.current = { gyms, onPick };
  });

  useEffect(() => {
    if (!box.current) return;
    let created: MapLibre;
    try {
      created = new MapLibre({ container: box.current, ...POLAND, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
    } catch (error) {
      console.error("[GymMap]", error); // no WebGL
      setFailed(true);
      return;
    }
    let loaded = false;
    created.setStyle(STYLE(isDarkTheme()), { transformStyle: (_, next) => localNames(next) });
    created.touchZoomRotate.disableRotation();
    created.addControl(new NavigationControl({ showCompass: false }), "top-right");
    created.on("error", (e) => {
      console.error("[GymMap]", e.error);
      if (!loaded) setFailed(true); // the style did not load; a single missing tile later is fine
    });
    created.on("load", () => {
      loaded = true;
      const accent = cssColor("--gg-a1") || "#10b981";
      created.addSource("gyms", { type: "geojson", data: toGeoJson(latest.current.gyms), cluster: true, clusterRadius: 44, clusterMaxZoom: 13 });
      created.addLayer({ id: "groups", type: "circle", source: "gyms", filter: ["has", "point_count"], paint: { "circle-color": accent, "circle-opacity": 0.85, "circle-radius": ["step", ["get", "point_count"], 16, 20, 20, 100, 26] } });
      created.addLayer({ id: "counts", type: "symbol", source: "gyms", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 12 }, paint: { "text-color": cssColor("--gg-on-accent") || "#ffffff" } });
      created.addLayer({ id: "points", type: "circle", source: "gyms", filter: ["!", ["has", "point_count"]], paint: { "circle-color": accent, "circle-radius": 9, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 } });
      created.addLayer({ id: "names", type: "symbol", source: "gyms", minzoom: 12, filter: ["!", ["has", "point_count"]], layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.1], "text-anchor": "top", "text-max-width": 9 }, paint: { "text-color": isDarkTheme() ? "#ffffff" : "#1b1f1d", "text-halo-color": isDarkTheme() ? "#000000" : "#ffffff", "text-halo-width": 1.2 } });
      setMap(created);
    });
    created.on("click", async (e) => {
      if (!created.getLayer("points")) return;
      // A finger is wider than a marker: look 12 px around the tap.
      const { x, y } = e.point;
      const [hit] = created.queryRenderedFeatures([[x - 12, y - 12], [x + 12, y + 12]], { layers: ["points", "groups"] });
      if (!hit || hit.geometry.type !== "Point") return;
      if (hit.layer.id === "points") {
        const gym = latest.current.gyms.find((g) => g.id === hit.properties.id);
        if (gym) latest.current.onPick(gym);
        return;
      }
      const zoom = await created.getSource<GeoJSONSource>("gyms")!.getClusterExpansionZoom(hit.properties.cluster_id);
      created.easeTo({ center: hit.geometry.coordinates as [number, number], zoom });
    });
    return () => {
      setMap(null);
      created.remove();
    };
  }, []);

  useEffect(() => {
    map?.getSource<GeoJSONSource>("gyms")?.setData(toGeoJson(gyms));
  }, [map, gyms]);

  useEffect(() => {
    if (!map || !position) return;
    const center: [number, number] = [position.longitude, position.latitude];
    const dot = document.createElement("div");
    dot.title = "Twoje położenie";
    dot.style.cssText = "width:16px;height:16px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 6px rgba(0,0,0,.5)";
    const marker = new Marker({ element: dot }).setLngLat(center).addTo(map);
    map.jumpTo({ center, zoom: NEARBY_ZOOM });
    return () => void marker.remove();
  }, [map, position]);

  if (failed) return fallback;
  return <div ref={box} data-testid="gym-map" role="region" aria-label="Mapa siłowni" style={{ height: "min(60dvh, 520px)" }} />;
}
