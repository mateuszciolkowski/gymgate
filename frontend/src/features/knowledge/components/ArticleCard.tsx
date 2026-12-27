import { articleReadKey, nextArticle, readMinutes } from "@/utils/articles";
import { loadDeviceFlag } from "@/utils/progressionStore";

/** "Warto wiedzieć" on Start (#579, ADR 112): one article not read yet; nothing once all are read. */
export function ArticleCard({ onOpen, onOpenAll }: { onOpen: (id: string) => void; onOpenAll: () => void }) {
  const article = nextArticle((id) => loadDeviceFlag(articleReadKey(id)));
  if (!article) return null;
  return (
    <section className="mb-5" data-testid="article-card">
      <div className="flex items-center justify-between gap-3 mb-2.5">
        <div className="gg-section-label text-label font-bold" style={{ color: "var(--gg-text-sub)" }}>
          Warto wiedzieć
        </div>
        <button type="button" onClick={onOpenAll} className="hit-44 text-[12px] font-bold cursor-pointer bg-transparent border-0 p-0" style={{ color: "var(--gg-a2)" }}>
          Wszystkie artykuły
        </button>
      </div>
      <button
        type="button"
        onClick={() => onOpen(article.id)}
        className="gg-card gg-look-card w-full p-4 text-left cursor-pointer transition-transform active:scale-[0.99]"
      >
        <span className="block font-barlow font-bold text-[18px] leading-tight" style={{ color: "var(--gg-text)" }}>
          {article.title}
        </span>
        <span className="block text-[13px] leading-5 mt-1" style={{ color: "var(--gg-text-sub)" }}>
          {article.lead}
        </span>
        <span className="block text-[12px] font-bold mt-2" style={{ color: "var(--gg-a2)" }}>
          Przeczytaj · {readMinutes(article)} min
        </span>
      </button>
    </section>
  );
}
