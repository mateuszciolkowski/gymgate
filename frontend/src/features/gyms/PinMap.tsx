import { useEffect, useRef, useState } from "react";
import { Map as MapLibre, Marker, NavigationControl } from "maplibre-gl";
import type { Position } from "@/utils/gymNear";
import { applyStyle, cssColor, POLAND } from "./mapStyle";

const STREET_ZOOM = 16;

/** The place of one gym (ADR 164): a tap on the map or dragging moves the pin. */
export default function PinMap({ position, onChange }: { position: Position | null; onChange: (position: Position) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<MapLibre | null>(null);
  const [failed, setFailed] = useState(false);
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });
  /** The place set here by hand: the map stays where it is. */
  const moved = useRef<Position | null>(null);

  useEffect(() => {
    if (!box.current) return;
    let created: MapLibre;
    try {
      created = new MapLibre({ container: box.current, ...POLAND, attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false });
    } catch (error) {
      console.error("[PinMap]", error); // no WebGL
      setFailed(true);
      return;
    }
    applyStyle(created);
    created.touchZoomRotate.disableRotation();
    created.addControl(new NavigationControl({ showCompass: false }), "top-right");
    created.on("click", ({ lngLat }) => {
      moved.current = { latitude: lngLat.lat, longitude: lngLat.lng };
      latest.current(moved.current);
    });
    setMap(created);
    return () => {
      setMap(null);
      created.remove();
    };
  }, []);

  useEffect(() => {
    if (!map || !position) return;
    const center: [number, number] = [position.longitude, position.latitude];
    const marker = new Marker({ draggable: true, color: cssColor("--gg-a1") || "#10b981" }).setLngLat(center).addTo(map);
    marker.on("dragend", () => {
      const { lat, lng } = marker.getLngLat();
      moved.current = { latitude: lat, longitude: lng };
      latest.current(moved.current);
    });
    if (moved.current !== position) map.jumpTo({ center, zoom: STREET_ZOOM });
    return () => void marker.remove();
  }, [map, position]);

  if (failed) return <p className="m-0 text-[13px]" style={{ color: "var(--gg-text-muted)" }}>Nie udało się wczytać mapy.</p>;
  return <div ref={box} data-testid="pin-map" role="region" aria-label="Miejsce siłowni na mapie" className="overflow-hidden rounded-xl" style={{ height: 240, border: "1px solid var(--gg-border-med)" }} />;
}
