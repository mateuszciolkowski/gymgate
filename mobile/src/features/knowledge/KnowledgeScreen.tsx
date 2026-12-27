import { useIsFocused, useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { ARTICLES, articleReadKey, readMinutes } from "@/domain/articles";
import { loadDeviceFlag } from "@/features/settings/progressionStore";
import { cardShape, fonts, pwaBarlow, useTheme } from "@/theme";
import { ScreenContainer, ScreenHeader } from "@/ui";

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
      <View style={styles.list}>
        {ARTICLES.map((a) => (
          <Pressable
            key={a.id}
            accessibilityRole="button"
            testID={`article-row-${a.id}`}
            onPress={() => router.push({ pathname: "/article", params: { id: a.id } })}
            style={[styles.card, cardShape(theme), { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <Text style={[styles.title, display(700, true), { color: c.text }]}>{a.title}</Text>
            <Text style={[styles.lead, { color: c.textSub }]}>{a.lead}</Text>
            <Text style={[styles.meta, { color: c.textMuted }]}>
              {readMinutes(a)} min{loadDeviceFlag(articleReadKey(a.id)) ? " · przeczytany" : ""}
            </Text>
          </Pressable>
        ))}
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  intro: { marginBottom: 16 },
  list: { gap: 10 },
  card: { padding: 16, gap: 4 },
  title: { fontFamily: pwaBarlow[700], fontSize: 16, lineHeight: 21 },
  lead: { fontFamily: fonts.dmSans[400], fontSize: 13, lineHeight: 20 },
  meta: { fontFamily: fonts.dmSans[400], fontSize: 12, lineHeight: 18 },
});
