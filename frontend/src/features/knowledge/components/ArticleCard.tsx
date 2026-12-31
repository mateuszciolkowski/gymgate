import { useEffect } from "react";
import { ARTICLE_SHOWN_KEY, articleReadKey, parseShownArticle, readMinutes, startArticle } from "@/utils/articles";
import { loadDeviceFlag, loadDeviceValue, saveDeviceValue } from "@/utils/progressionStore";
import { localDayString } from "@/utils/workoutDates";
import { ArticlePicture } from "./ArticlePicture";

/** One article on Start as a slim strip (ADR 112, 152): the same one until it is read, a new one at most once a week. */
export function ArticleCard({ onOpen }: { onOpen: (id: string) => void }) {
  const shown = parseShownArticle(loadDeviceValue(ARTICLE_SHOWN_KEY));
  const today = localDayString(new Date());
  const article = startArticle((id) => loadDeviceFlag(articleReadKey(id)), shown, today);
  const fresh = article && article.id !== shown?.id ? `${article.id}|${today}` : null;
  useEffect(() => {
    if (fresh) saveDeviceValue(ARTICLE_SHOWN_KEY, fresh);
  }, [fresh]);
  if (!article) return null;
  return (
    <button
      type="button"
      data-testid="article-card"
      onClick={() => onOpen(article.id)}
      className="gg-card gg-look-card w-full p-2 pr-3.5 flex items-center gap-3 text-left cursor-pointer transition-transform active:scale-[0.99]"
    >
      <ArticlePicture article={article} />
      <span className="min-w-0">
        <span className="block text-[12px]" style={{ color: "var(--gg-text-muted)" }}>Artykuł · {readMinutes(article)} min</span>
        <span className="block text-[14px] leading-5 font-bold line-clamp-2" style={{ color: "var(--gg-text)" }}>{article.title}</span>
      </span>
    </button>
  );
}
