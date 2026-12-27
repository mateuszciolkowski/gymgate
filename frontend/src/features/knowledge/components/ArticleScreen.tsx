import { useEffect } from "react";
import { Button, ScreenHeader } from "@/components/ui";
import { ARTICLES, articleReadKey } from "@/utils/articles";
import { saveDeviceFlag } from "@/utils/progressionStore";

/** One article with its sources (#579, ADR 112). Opening it marks it as read on this device. Same as the app's ArticleScreen. */
export function ArticleScreen({ id, onBack, onOpen }: { id: string; onBack: () => void; onOpen: (id: string) => void }) {
  const index = ARTICLES.findIndex((a) => a.id === id);
  const article = ARTICLES[index];
  const next = ARTICLES[index + 1];
  useEffect(() => {
    if (article) saveDeviceFlag(articleReadKey(article.id));
  }, [article]);
  if (!article) return null;
  return (
    <article className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto wide:px-8 wide:pb-10">
      <ScreenHeader title={article.title} label="Wiedza o treningu" onBack={onBack} />
      <p className="text-[16px] leading-6 font-semibold m-0 mb-5" style={{ color: "var(--gg-text)" }}>
        {article.lead}
      </p>
      {article.sections.map((s) => (
        <section key={s.heading} className="mb-5">
          <h2 className="font-barlow font-bold text-[18px] leading-tight m-0 mb-1.5" style={{ color: "var(--gg-text)" }}>
            {s.heading}
          </h2>
          {s.paragraphs.map((p) => (
            <p key={p} className="text-[15px] leading-6 m-0 mb-2" style={{ color: "var(--gg-text-sub)" }}>
              {p}
            </p>
          ))}
        </section>
      ))}
      <section className="mb-6 pt-4 border-t" style={{ borderColor: "var(--gg-border)" }} data-testid="article-sources">
        <h2 className="text-label font-bold m-0 mb-2" style={{ color: "var(--gg-text-sub)" }}>
          Źródła
        </h2>
        <ul className="m-0 p-0 list-none flex flex-col gap-2">
          {article.sources.map((s) => (
            <li key={s.url}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[13px] leading-5 underline" style={{ color: "var(--gg-text-sub)" }}>
                {s.label}
              </a>
            </li>
          ))}
        </ul>
        <p className="text-[12px] leading-[18px] m-0 mt-3" style={{ color: "var(--gg-text-muted)" }}>
          To ogólne informacje dla zdrowych dorosłych, a nie porada lekarska.
        </p>
      </section>
      {next && (
        <Button variant="secondary" fullWidth onClick={() => onOpen(next.id)}>
          Dalej: {next.title}
        </Button>
      )}
    </article>
  );
}
