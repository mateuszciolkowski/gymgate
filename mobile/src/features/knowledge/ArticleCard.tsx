import { useIsFocused, useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ARTICLE_SHOWN_KEY, articleReadKey, parseShownArticle, readMinutes, startArticle } from "@/domain/articles";
import { localDayString } from "@/domain/workoutDates";
import { loadDeviceFlag, loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";
import { cardShape, fonts, useTheme } from "@/theme";
import { Icon, type IconName } from "@/ui/icons";

const PICTURES: Record<string, IconName> = { plan: "plans", sets: "statBars", progress: "trendUp", rest: "clock", technique: "dumbbell" };

/** One article on Start as a slim strip (ADR 112, 152): the same one until it is read, a new one at most once a week. Same as the PWA's ArticleCard. */
export function ArticleCard() {
  const { theme } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  // Start stays mounted under the article, so it reads the marks again when it comes back.
  useIsFocused();
  const shown = parseShownArticle(loadDeviceValue(ARTICLE_SHOWN_KEY));
  const today = localDayString(new Date());
  const article = startArticle((id) => loadDeviceFlag(articleReadKey(id)), shown, today);
  const fresh = article && article.id !== shown?.id ? `${article.id}|${today}` : null;
  useEffect(() => {
    if (fresh) saveDeviceValue(ARTICLE_SHOWN_KEY, fresh);
  }, [fresh]);
  if (!article) return null;
  return (
    <Pressable
      accessibilityRole="button"
      testID="article-card"
      onPress={() => router.push({ pathname: "/article", params: { id: article.id } })}
      style={({ pressed }) => [styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border, transform: [{ scale: pressed ? 0.99 : 1 }] }]}
    >
      <View style={[styles.picture, { backgroundColor: c.surface2 }]}>
        <Icon name={PICTURES[article.id] ?? "book"} size={24} strokeWidth={1.8} color={c.a2} />
      </View>
      <View style={styles.main}>
        <Text style={[styles.label, { color: c.textMuted }]}>Artykuł · {readMinutes(article)} min</Text>
        <Text numberOfLines={2} style={[styles.title, { color: c.text }]}>
          {article.title}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: "100%", flexDirection: "row", alignItems: "center", gap: 12, borderRadius: 16, borderWidth: 1, padding: 8, paddingRight: 14 },
  picture: { width: 48, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  main: { flex: 1, minWidth: 0 },
  label: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
  title: { fontFamily: fonts.dmSans[700], fontSize: 14, lineHeight: 20 },
});
