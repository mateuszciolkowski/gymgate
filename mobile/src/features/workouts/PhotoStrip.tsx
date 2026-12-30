import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";
import { API_BASE } from "@/api/config";
import { resolvePhotoUrl } from "@/domain/photoCache";
import { sortPhotosByStage } from "@/domain/photoOrder";
import type { Exercise } from "@/domain/types";
import { fonts, tabularNums, useTheme } from "@/theme";
import { ScaledText as Text } from "@/ui/ScaledText";

/** What waits in the workout, in pictures (ADR 141, PWA PhotoStrip): up to four tiles, the last one says how many more. Nothing without photos. */
export function PhotoStrip({ exercises, total }: { exercises: Pick<Exercise, "id" | "name" | "photos">[]; /** All exercises of the day. */ total: number }) {
  const c = useTheme().theme.colors;
  const pictured = exercises.filter((e) => e.photos?.length);
  if (pictured.length === 0) return null;
  const shown = pictured.slice(0, total > 4 || pictured.length < total ? 3 : 4);
  const more = total - shown.length;
  return (
    <View testID="photo-strip" style={styles.strip}>
      {shown.map((e) => (
        <Image key={e.id} source={{ uri: resolvePhotoUrl(sortPhotosByStage(e.photos!)[0]!.photoUrl, API_BASE) }} cachePolicy="disk" contentFit="cover" accessibilityLabel={e.name} style={[styles.tile, { backgroundColor: c.surface2, borderColor: c.borderMed }]} />
      ))}
      {more > 0 ? (
        <View style={[styles.tile, styles.more, { backgroundColor: c.surface2, borderColor: c.surface2 }]}>
          <Text accessibilityLabel={`i jeszcze ${more}`} style={[styles.moreText, tabularNums, { color: c.textSub }]}>{`+${more}`}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: "row", gap: 8, maxWidth: 360 },
  // A quarter of the row, also when there are fewer.
  tile: { flexGrow: 0, flexShrink: 1, flexBasis: "25%", aspectRatio: 1, borderRadius: 12, borderWidth: 1, overflow: "hidden" },
  more: { alignItems: "center", justifyContent: "center" },
  moreText: { fontFamily: fonts.dmSans[700], fontSize: 15, lineHeight: 21 },
});
