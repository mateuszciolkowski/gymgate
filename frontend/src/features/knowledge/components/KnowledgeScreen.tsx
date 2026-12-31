import { ScreenHeader } from "@/components/ui";
import { ARTICLE_GROUPS, ARTICLES, articleReadKey, readMinutes } from "@/utils/articles";
import { loadDeviceFlag } from "@/utils/progressionStore";
import { ArticlePicture } from "./ArticlePicture";

/** "Wiedza o treningu" (#579, ADR 112): every article, with the read ones marked. Same as the app's KnowledgeScreen. */
export function KnowledgeScreen({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }) {
  return (
    <div className="px-5 pt-6 pb-28 screen-enter max-w-2xl mx-auto wide:px-8 wide:pb-10">
      <ScreenHeader title="Wiedza o treningu" onBack={onBack} />
      <p className="text-[13px] leading-5 m-0 mb-4" style={{ color: "var(--gg-text-sub)" }}>
        Krótko i na podstawie badań. Źródła są pod każdym artykułem.
      </p>
      {ARTICLE_GROUPS.map((g) => (
        <section key={g.id} className="mb-6">
          <h2 className="font-barlow font-bold text-[18px] leading-tight m-0 mb-2.5" style={{ color: "var(--gg-text)" }}>
            {g.title}
          </h2>
          <div className="flex flex-col gap-2.5">
            {ARTICLES.filter((a) => a.group === g.id).map((a) => (
              <button
                key={a.id}
                type="button"
                data-testid={`article-row-${a.id}`}
                onClick={() => onOpen(a.id)}
                className="gg-card gg-look-card w-full p-4 flex items-start gap-3 text-left cursor-pointer transition-transform active:scale-[0.99]"
              >
                <ArticlePicture article={a} />
                <span className="min-w-0">
                <span className="block font-barlow font-bold text-[16px] leading-tight" style={{ color: "var(--gg-text)" }}>
                  {a.title}
                </span>
                <span className="block text-[13px] leading-5 mt-1" style={{ color: "var(--gg-text-sub)" }}>
                  {a.lead}
                </span>
                <span className="block text-[12px] mt-1.5" style={{ color: "var(--gg-text-muted)" }}>
                  {readMinutes(a)} min{loadDeviceFlag(articleReadKey(a.id)) ? " · przeczytany" : ""}
                </span>
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
