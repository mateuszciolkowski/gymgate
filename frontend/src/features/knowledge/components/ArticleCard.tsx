import { useEffect } from "react";
import { ARTICLE_SHOWN_KEY, articleReadKey, parseShownArticle, readMinutes, startArticle } from "@/utils/articles";
import { loadDeviceFlag, loadDeviceValue, saveDeviceValue } from "@/utils/progressionStore";
import { localDayString } from "@/utils/workoutDates";

const PICTURES: Record<string, string> = {
  plan: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 3h6v4H9zM9 12h6M9 16h4",
  sets: "M4 20v-6M12 20V9M20 20V4",
  progress: "M3 17l6-6 4 4 8-8M15 7h6v6",
  rest: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
  technique: "M2 9.5v5M5 7v10M19 7v10M22 9.5v5M5 12h14",
};
const BOOK = "M12 6.5C10 5 7 4.5 3.5 5v13.5c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5zM12 6.5V20";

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
      <span className="shrink-0 w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: "var(--gg-surface2)", color: "var(--gg-a2)" }}>
        <svg className="gg-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={PICTURES[article.id] ?? BOOK} />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-[12px]" style={{ color: "var(--gg-text-muted)" }}>Artykuł · {readMinutes(article)} min</span>
        <span className="block text-[14px] leading-5 font-bold line-clamp-2" style={{ color: "var(--gg-text)" }}>{article.title}</span>
      </span>
    </button>
  );
}
