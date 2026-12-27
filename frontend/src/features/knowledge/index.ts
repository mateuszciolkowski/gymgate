import { lazyScreen } from "@/utils/lazyScreen";

export { ArticleCard } from "./components/ArticleCard";
export const KnowledgeScreen = lazyScreen(() => import("./components/KnowledgeScreen").then((m) => m.KnowledgeScreen));
export const ArticleScreen = lazyScreen(() => import("./components/ArticleScreen").then((m) => m.ArticleScreen));
