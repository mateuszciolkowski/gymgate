import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ARTICLES, articleReadKey } from "@/domain/articles";
import { saveDeviceFlag } from "@/features/settings/progressionStore";
import { fonts, pwaBarlow, useTheme } from "@/theme";
import { Button, openUrl, ScreenContainer, ScreenHeader } from "@/ui";
import { HIT_SLOP_Y } from "@/ui/touch";

/** One article with its sources (#579, ADR 112). Opening it marks it as read on this device. Same as the PWA's ArticleScreen. */
export function ArticleScreen() {
  const { theme, display } = useTheme();
  const c = theme.colors;
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const index = ARTICLES.findIndex((a) => a.id === id);
  const article = ARTICLES[index];
  const next = ARTICLES[index + 1];
  useEffect(() => {
    if (article) saveDeviceFlag(articleReadKey(article.id));
  }, [article]);
  if (!article) return null;
  return (
    // The key starts the next article from its top.
    <ScreenContainer key={article.id}>
      <ScreenHeader title={article.title} label="Wiedza o treningu" onBack={() => router.back()} />
      <Text style={[styles.lead, { color: c.text }]}>{article.lead}</Text>
      {article.sections.map((s) => (
        <View key={s.heading} style={styles.section}>
          <Text accessibilityRole="header" style={[styles.heading, display(700, true), { color: c.text }]}>
            {s.heading}
          </Text>
          {s.paragraphs.map((p) => (
            <Text key={p} style={[styles.text, { color: c.textSub }]}>
              {p}
            </Text>
          ))}
        </View>
      ))}
      <View testID="article-sources" style={[styles.sources, { borderTopColor: c.border }]}>
        <Text accessibilityRole="header" style={[styles.label, { color: c.textSub }]}>
          Źródła
        </Text>
        {article.sources.map((s) => (
          <Pressable key={s.url} accessibilityRole="link" hitSlop={HIT_SLOP_Y} onPress={() => openUrl(s.url)}>
            <Text style={[styles.source, { color: c.textSub }]}>{s.label}</Text>
          </Pressable>
        ))}
        <Text style={[styles.note, { color: c.textMuted }]}>To ogólne informacje dla zdrowych dorosłych, a nie porada lekarska.</Text>
      </View>
      {next ? (
        <Button variant="secondary" fullWidth testID="article-next" onPress={() => router.replace({ pathname: "/article", params: { id: next.id } })}>
          {`Dalej: ${next.title}`}
        </Button>
      ) : null}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  lead: { fontFamily: fonts.dmSans[600], fontSize: 16, lineHeight: 24, marginBottom: 20 },
  section: { marginBottom: 14 },
  heading: { fontFamily: pwaBarlow[700], fontSize: 18, lineHeight: 23, marginBottom: 6 },
  text: { fontFamily: fonts.dmSans[400], fontSize: 15, lineHeight: 24, marginBottom: 8 },
  sources: { borderTopWidth: 1, paddingTop: 16, marginBottom: 24, gap: 8 },
  label: { fontFamily: fonts.dmSans[700], fontSize: 12, lineHeight: 18 },
  source: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20, textDecorationLine: "underline" },
  note: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18, marginTop: 4 },
});
