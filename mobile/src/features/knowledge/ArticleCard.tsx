import { useIsFocused, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { articleReadKey, nextArticle, readMinutes } from "@/domain/articles";
import { loadDeviceFlag } from "@/features/settings/progressionStore";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { HIT_SLOP_Y } from "@/ui/touch";

/** "Warto wiedzieć" on Start (#579, ADR 112): one article not read yet; nothing once all are read. Same as the PWA's ArticleCard. */
export function ArticleCard() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  // Start stays mounted under the article, so it reads the marks again when it comes back.
  useIsFocused();
  const article = nextArticle((id) => loadDeviceFlag(articleReadKey(id)));
  if (!article) return null;
  return (
    <View style={styles.root} testID="article-card">
      <View style={styles.head}>
        <Text style={[styles.label, { color: c.textSub }]}>Warto wiedzieć</Text>
        <Pressable accessibilityRole="button" testID="article-all" hitSlop={HIT_SLOP_Y} onPress={() => router.push("/knowledge")}>
          <Text style={[styles.label, { color: c.a2 }]}>Wszystkie artykuły</Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        testID="article-open"
        onPress={() => router.push({ pathname: "/article", params: { id: article.id } })}
        style={({ pressed }) => [styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
      >
        <Text style={[styles.title, display(700, true), { color: c.text }]}>{article.title}</Text>
        <Text style={[styles.lead, { color: c.textSub }]}>{article.lead}</Text>
        <Text style={[styles.label, styles.read, { color: c.a2 }]}>Przeczytaj · {readMinutes(article)} min</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginBottom: 20 },
  head: { flexDirection: "row", justifyContent: "space-between", gap: 12, marginBottom: 10 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  card: { padding: 16 },
  title: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 23 },
  lead: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20, marginTop: 4 },
  read: { marginTop: 8 },
});
