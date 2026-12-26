import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { useImperativeHandle, useRef, type Ref } from "react";
import { PixelRatio, StyleSheet, View } from "react-native";
import Svg, { Rect, Text } from "react-native-svg";
import { SHARE_CARD, shareFileName, type ShareShape } from "@/domain/shareCard";
import { fonts } from "@/theme";

export interface ShareCardHandle {
  /** Opens the system share sheet with the picture. */
  share: () => Promise<void>;
}

/** The picture of the workout (#510, ADR 104), drawn out of sight so it can be saved as a PNG. The PWA draws the same shapes on a canvas. */
export function ShareCard({ shapes, date, ref }: { shapes: readonly ShareShape[]; date: string; ref: Ref<ShareCardHandle> }) {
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
  // The PNG has the pixels of the view, so the view is that much smaller than the picture.
  const scale = 1 / PixelRatio.get();
  return (
    <View style={styles.hidden} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg ref={svg} width={SHARE_CARD.width * scale} height={SHARE_CARD.height * scale} viewBox={`0 0 ${SHARE_CARD.width} ${SHARE_CARD.height}`}>
        {shapes.map((s, i) =>
          s.kind === "rect" ? (
            <Rect key={i} x={s.x} y={s.y} width={s.width} height={s.height} rx={s.radius} fill={s.fill} />
          ) : (
            <Text key={i} x={s.x} y={s.y} fontSize={s.size} fontFamily={fonts.dmSans[s.bold ? 700 : 400]} textAnchor={s.end ? "end" : "start"} fill={s.fill}>
              {s.text}
            </Text>
          ),
        )}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({ hidden: { position: "absolute", left: -10000, top: 0 } });
