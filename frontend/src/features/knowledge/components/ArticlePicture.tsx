import type { Article } from "@/utils/articles";

/** The drawing of an article in a small square, on Start and in the list. */
export function ArticlePicture({ article }: { article: Article }) {
  return (
    <span className="shrink-0 w-12 h-12 rounded-xl flex items-center justify-center" style={{ background: "var(--gg-surface2)", color: "var(--gg-a2)" }}>
      <svg className="gg-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={article.picture} />
      </svg>
    </span>
  );
}
