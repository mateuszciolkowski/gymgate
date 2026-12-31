import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import type { Article } from "@/domain/articles";
import { useTheme } from "@/theme";

/** The drawing of an article in a small square, on Start and in the list (PWA ArticlePicture). */
export function ArticlePicture({ article }: { article: Article }) {
  const c = useTheme().theme.colors;
  return (
    <View style={[styles.picture, { backgroundColor: c.surface2 }]}>
      <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={c.a2} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
        <Path d={article.picture} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
