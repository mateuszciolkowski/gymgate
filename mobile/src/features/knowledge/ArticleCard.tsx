import { useIsFocused, useRouter } from "expo-router";
import { useEffect } from "react";
import { ARTICLE_SHOWN_KEY, articleReadKey, parseShownArticle, readMinutes, startArticle } from "@/domain/articles";
import { localDayString } from "@/domain/workoutDates";
import { loadDeviceFlag, loadDeviceValue, saveDeviceValue } from "@/features/settings/progressionStore";
import { StartTile } from "@/ui/StartTile";

/** The one tile to read (ADR 172, PWA ArticleCard): the same article until it is read, a new one at most once a week, in between and during a workout the list. */
export function ArticleCard({ listOnly }: { listOnly: boolean }) {
  const router = useRouter();
  // Start stays mounted under the article, so it reads the marks again when it comes back.
  useIsFocused();
  const shown = parseShownArticle(loadDeviceValue(ARTICLE_SHOWN_KEY));
  const today = localDayString(new Date());
  const article = listOnly ? null : startArticle((id) => loadDeviceFlag(articleReadKey(id)), shown, today);
  const fresh = article && article.id !== shown?.id ? `${article.id}|${today}` : null;
  useEffect(() => {
    if (fresh) saveDeviceValue(ARTICLE_SHOWN_KEY, fresh);
  }, [fresh]);
  if (!article) return <StartTile testID="tile-knowledge" icon="book" label="Wiedza" text="Wszystkie artykuły" onPress={() => router.push("/knowledge")} />;
  return <StartTile testID="article-card" picture={article.picture} label={`Artykuł · ${readMinutes(article)} min`} text={article.title} onPress={() => router.push({ pathname: "/article", params: { id: article.id } })} />;
}
