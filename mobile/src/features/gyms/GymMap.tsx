import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, GeoJSONSource, Layer, Map, type CameraRef, type GeoJSONSourceRef, type StyleSpecification } from "@maplibre/maplibre-react-native";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import type { Position } from "@/domain/gymNear";
import type { GymLike } from "@/domain/gymSearch";
import { fonts, useTheme } from "@/theme";

// OpenFreeMap: OpenStreetMap tiles without a key or cookies (ADR 019). Its style labels places in English; "name" is the local name.
async function loadStyle(dark: boolean): Promise<StyleSpecification> {
  const res = await fetch(`https://tiles.openfreemap.org/styles/${dark ? "dark" : "positron"}`);
  if (!res.ok) throw new Error(`Map style: HTTP ${res.status}`);
  return JSON.parse((await res.text()).replaceAll('"name_en"', '"name"')) as StyleSpecification;
}

const POLAND = { center: [19.2, 52.1] as [number, number], zoom: 4.6 };
const NEARBY_ZOOM = 13;

const point = (longitude: number, latitude: number, properties: { id: string; name: string } | null) => ({
  type: "Feature" as const,
  properties,
  geometry: { type: "Point" as const, coordinates: [longitude, latitude] },
});

interface Props {
  gyms: readonly GymLike[];
  position: Position | null;
  onPick: (gym: GymLike) => void;
}

/** Map of the gyms (#250; PWA GymMap): a tap on a group zooms in, a tap on a gym picks it. */
export function GymMap({ gyms, position, onPick }: Props) {
  const { theme, isDark } = useTheme();
  const c = theme.colors;
  const { height } = useWindowDimensions();
  const camera = useRef<CameraRef>(null);
  const source = useRef<GeoJSONSourceRef>(null);
  const [style, setStyle] = useState<StyleSpecification | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    loadStyle(isDark).then(
      (s) => alive && setStyle(s),
      () => alive && setFailed(true),
    );
    return () => {
      alive = false;
    };
  }, [isDark]);

  const data = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: gyms.flatMap((g) => (g.latitude == null || g.longitude == null ? [] : [point(g.longitude, g.latitude, { id: g.id, name: g.name })])),
    }),
    [gyms],
  );

  useEffect(() => {
    if (position) camera.current?.jumpTo({ center: [position.longitude, position.latitude], zoom: NEARBY_ZOOM });
  }, [position]);

  const press = async (feature: GeoJSON.Feature | undefined) => {
    if (feature?.geometry.type !== "Point") return;
    const { id, cluster_id } = feature.properties ?? {};
    if (cluster_id == null) {
      const gym = gyms.find((g) => g.id === id);
      if (gym) onPick(gym);
      return;
    }
    const zoom = await source.current?.getClusterExpansionZoom(cluster_id);
    if (zoom != null) camera.current?.easeTo({ center: feature.geometry.coordinates as [number, number], zoom, duration: 300 });
  };

  if (failed || !style) {
    return <Text style={[styles.message, { color: c.textMuted }]}>{failed ? "Nie udało się wczytać mapy. Wyszukiwarka działa dalej." : "Wczytywanie mapy…"}</Text>;
  }
  return (
    <View testID="gym-map" accessibilityLabel="Mapa siłowni" style={{ height: Math.min(height * 0.6, 520) }}>
      <Map mapStyle={style} style={styles.fill} touchRotate={false} touchPitch={false} logo={false} compass={false} onDidFailLoadingMap={() => setFailed(true)}>
        <Camera ref={camera} initialViewState={position ? { center: [position.longitude, position.latitude], zoom: NEARBY_ZOOM } : POLAND} />
        <GeoJSONSource ref={source} id="gyms" data={data} cluster clusterRadius={44} clusterMaxZoom={13} onPress={(e) => void press(e.nativeEvent.features[0])}>
          <Layer id="groups" type="circle" filter={["has", "point_count"]} paint={{ "circle-color": c.a1, "circle-opacity": 0.85, "circle-radius": ["step", ["get", "point_count"], 16, 20, 20, 100, 26] }} />
          <Layer id="counts" type="symbol" filter={["has", "point_count"]} layout={{ "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Bold"], "text-size": 12 }} paint={{ "text-color": "#ffffff" }} />
          <Layer id="points" type="circle" filter={["!", ["has", "point_count"]]} paint={{ "circle-color": c.a1, "circle-radius": 9, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2 }} />
          <Layer
            id="names"
            type="symbol"
            minzoom={12}
            filter={["!", ["has", "point_count"]]}
            layout={{ "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.1], "text-anchor": "top", "text-max-width": 9 }}
            paint={{ "text-color": isDark ? "#ffffff" : "#1b1f1d", "text-halo-color": isDark ? "#000000" : "#ffffff", "text-halo-width": 1.2 }}
          />
        </GeoJSONSource>
        {position ? (
          <GeoJSONSource id="me" data={point(position.longitude, position.latitude, null)}>
            <Layer id="me-dot" type="circle" paint={{ "circle-color": "#3b82f6", "circle-radius": 7, "circle-stroke-color": "#ffffff", "circle-stroke-width": 3 }} />
          </GeoJSONSource>
        ) : null}
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  message: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 19, paddingHorizontal: 14, paddingVertical: 12 },
});
