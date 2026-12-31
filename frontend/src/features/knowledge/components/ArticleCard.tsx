import { useEffect } from "react";
import { ARTICLE_SHOWN_KEY, articleReadKey, parseShownArticle, readMinutes, startArticle } from "@/utils/articles";
import { loadDeviceFlag, loadDeviceValue, saveDeviceValue } from "@/utils/progressionStore";
import { localDayString } from "@/utils/workoutDates";
import { StartTile } from "@/features/workouts/components/StartTile";

/** The one tile to read (ADR 172): the same article until it is read, a new one at most once a week, in between and during a workout the list. */
export function ArticleCard({ onOpen, onOpenAll, listOnly }: { onOpen: (id: string) => void; onOpenAll: () => void; listOnly: boolean }) {
  const shown = parseShownArticle(loadDeviceValue(ARTICLE_SHOWN_KEY));
  const today = localDayString(new Date());
  const article = listOnly ? null : startArticle((id) => loadDeviceFlag(articleReadKey(id)), shown, today);
  const fresh = article && article.id !== shown?.id ? `${article.id}|${today}` : null;
  useEffect(() => {
    if (fresh) saveDeviceValue(ARTICLE_SHOWN_KEY, fresh);
  }, [fresh]);
  if (!article) return <StartTile testId="tile-knowledge" icon="book" label="Wiedza" text="Wszystkie artykuły" onClick={onOpenAll} />;
  return <StartTile testId="article-card" picture={article.picture} label={`Artykuł · ${readMinutes(article)} min`} text={article.title} onClick={() => onOpen(article.id)} />;
}
