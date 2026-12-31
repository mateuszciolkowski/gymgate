import { useIsFocused, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ARTICLE_GROUPS, ARTICLES, articleReadKey, readMinutes } from "@/domain/articles";
import { loadDeviceFlag } from "@/features/settings/progressionStore";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { ScreenContainer, ScreenHeader } from "@/ui";
import { ArticlePicture } from "./ArticlePicture";

/** "Wiedza o treningu" (#579, ADR 112): every article, with the read ones marked. Same as the PWA's KnowledgeScreen. */
export function KnowledgeScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  useIsFocused();
  return (
    <ScreenContainer>
      <ScreenHeader title="Wiedza o treningu" onBack={() => router.back()} />
      <Text style={[styles.lead, styles.intro, { color: c.textSub }]}>Krótko i na podstawie badań. Źródła są pod każdym artykułem.</Text>
      {ARTICLE_GROUPS.map((g) => (
        <View key={g.id} style={styles.group}>
          <Text accessibilityRole="header" style={[styles.heading, display(700, true), { color: c.text }]}>
            {g.title}
          </Text>
          <View style={styles.list}>
            {ARTICLES.filter((a) => a.group === g.id).map((a) => (
              <Pressable
                key={a.id}
                accessibilityRole="button"
                testID={`article-row-${a.id}`}
                onPress={() => router.push({ pathname: "/article", params: { id: a.id } })}
                style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}
              >
                <ArticlePicture article={a} />
                <View style={styles.main}>
                <Text style={[styles.title, display(700, true), { color: c.text }]}>{a.title}</Text>
                <Text style={[styles.lead, { color: c.textSub }]}>{a.lead}</Text>
                <Text style={[styles.meta, { color: c.textMuted }]}>
                  {readMinutes(a)} min{loadDeviceFlag(articleReadKey(a.id)) ? " · przeczytany" : ""}
                </Text>
                </View>
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: 16 },
  group: { marginBottom: 24 },
  heading: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 23, marginBottom: 10 },
  list: { gap: 10 },
  card: { padding: 16, flexDirection: "row", alignItems: "flex-start", gap: 12 },
  main: { flex: 1, minWidth: 0, gap: 4 },
  title: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 21 },
  lead: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
