import { fireEvent, screen } from "@testing-library/react-native";
import { ARTICLES, articleReadKey } from "@/domain/articles";
import { setProgressionStore } from "@/features/settings/progressionStore";
import { renderThemed } from "@/ui/testUtils";
import { ArticleScreen } from "./ArticleScreen";
import { KnowledgeScreen } from "./KnowledgeScreen";

const mockRouter = { push: jest.fn(), back: jest.fn(), replace: jest.fn() };
const mockParams = { id: "" };
jest.mock("expo-router", () => ({ useRouter: () => mockRouter, useIsFocused: () => true, useLocalSearchParams: () => mockParams }));

describe("Wiedza o treningu (ADR 112)", () => {
  let kv: Map<string, string>;
  beforeEach(() => {
    kv = new Map();
    setProgressionStore({ getItemSync: (k) => kv.get(k) ?? null, setItemSync: (k, v) => void kv.set(k, v) });
  });
  afterAll(() => setProgressionStore(null));

  it("an article shows its text and sources, is marked as read and leads to the next one", async () => {
    const [first, second] = ARTICLES;
    mockParams.id = first.id;
    await renderThemed(<ArticleScreen />);
    for (const s of first.sections) expect(screen.getByText(s.heading)).toBeOnTheScreen();
    expect(screen.getAllByRole("link")).toHaveLength(first.sources.length);
    expect(kv.get(articleReadKey(first.id))).toBe("1");
    await fireEvent.press(screen.getByTestId("article-next"));
    expect(mockRouter.replace).toHaveBeenCalledWith({ pathname: "/article", params: { id: second.id } });
  });

  it("the list has every article and marks the read ones", async () => {
    kv.set(articleReadKey(ARTICLES[1].id), "1");
    await renderThemed(<KnowledgeScreen />);
    expect(screen.getAllByTestId(/^article-row-/)).toHaveLength(ARTICLES.length);
    for (const title of ["Na początek", "Trening", "Odpoczynek", "Jedzenie"]) expect(screen.getByRole("header", { name: title })).toBeOnTheScreen();
    expect(screen.getAllByText(/przeczytany/)).toHaveLength(1);
    await fireEvent.press(screen.getByTestId(`article-row-${ARTICLES[0].id}`));
    expect(mockRouter.push).toHaveBeenCalledWith({ pathname: "/article", params: { id: ARTICLES[0].id } });
  });
});
