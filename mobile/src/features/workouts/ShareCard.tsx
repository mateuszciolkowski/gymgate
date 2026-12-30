import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useImperativeHandle, useRef, type Ref } from "react";
import { PixelRatio, StyleSheet, View } from "react-native";
import Svg, { Image, Path, Rect, Text } from "react-native-svg";
import { shareFileName, type SharePicture, type ShareShape } from "@/domain/shareCard";
import { fonts } from "@/theme";
import { THING_PICTURES } from "@/ui/ThingPicture";

export interface ShareCardHandle {
  /** Opens the system share sheet with the picture. */
  share: () => Promise<void>;
}

const shapeOf = (s: ShareShape, key: number) => {
  switch (s.kind) {
    case "rect":
      return <Rect key={key} x={s.x} y={s.y} width={s.width} height={s.height} rx={s.radius} fill={s.fill} />;
    case "path":
      return <Path key={key} d={s.d} fill={s.fill} transform={`translate(${s.x} ${s.y}) scale(${s.scale})`} />;
    case "thing":
      return <Image key={key} x={s.x} y={s.y} width={s.width} height={s.height} href={THING_PICTURES[s.thing]} preserveAspectRatio="xMidYMid meet" />;
    case "text":
      return (
        <Text key={key} x={s.x} y={s.y} fontSize={s.size} fontFamily={fonts.dmSans[s.bold ? 700 : 400]} textAnchor={s.end ? "end" : "start"} fill={s.fill}>
          {s.text}
        </Text>
      );
  }
};

const PREVIEW_HEIGHT = 380;

/** The picture of the workout (ADR 104, ADR 160): a preview, and the same drawn out of sight in full size to be saved as a PNG. The PWA draws the same shapes on a canvas. */
export function ShareCard({ picture, date, ref }: { picture: SharePicture; date: string; ref: Ref<ShareCardHandle> }) {
  const svg = useRef<Svg>(null);
  useImperativeHandle(ref, () => ({
    share: async () => {
      const base64 = await new Promise<string>((resolve, reject) => (svg.current ? svg.current.toDataURL(resolve) : reject(new Error("no picture"))));
      const file = new File(Paths.cache, shareFileName(date));
      file.create({ overwrite: true });
      file.write(base64.replace(/\s/g, ""), { encoding: "base64" });
      await Sharing.shareAsync(file.uri, { mimeType: "image/png", UTI: "public.png" });
    },
  }));
  const { width, height } = picture;
  const viewBox = `0 0 ${width} ${height}`;
  const shapes = picture.shapes.map(shapeOf);
  // The PNG has the pixels of the view, so the view is that much smaller than the picture.
  const scale = 1 / PixelRatio.get();
  return (
    <>
      <View testID="share-preview" accessible accessibilityRole="image" accessibilityLabel="Podgląd zdjęcia z treningu" style={[styles.preview, { aspectRatio: width / height }]}>
        <Svg width="100%" height="100%" viewBox={viewBox}>{shapes}</Svg>
      </View>
      <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg ref={svg} width={width * scale} height={height * scale} viewBox={viewBox}>{shapes}</Svg>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  preview: { height: PREVIEW_HEIGHT, maxWidth: "100%", alignSelf: "center", marginTop: 12, borderRadius: 12, overflow: "hidden" },
  hidden: { position: "absolute", left: -10000, top: 0 },
});
