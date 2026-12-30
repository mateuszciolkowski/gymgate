// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { ARTICLES, articleReadKey } from "@/utils/articles";
import { loadDeviceFlag } from "@/utils/progressionStore";
import { ArticleScreen } from "./ArticleScreen";
import { KnowledgeScreen } from "./KnowledgeScreen";

describe("Wiedza o treningu (ADR 112)", () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it("an article shows its text and linked sources, is marked as read and leads to the next one", () => {
    const [first, second] = ARTICLES;
    const onOpen = vi.fn();
    render(<ArticleScreen id={first.id} onBack={vi.fn()} onOpen={onOpen} />);
    for (const s of first.sections) expect(screen.getByRole("heading", { name: s.heading })).toBeTruthy();
    const links = within(screen.getByTestId("article-sources")).getAllByRole("link") as HTMLAnchorElement[];
    expect(links.map((l) => l.href)).toEqual(first.sources.map((s) => s.url));
    expect(loadDeviceFlag(articleReadKey(first.id))).toBe(true);
    fireEvent.click(screen.getByText(`Dalej: ${second.title}`));
    expect(onOpen).toHaveBeenCalledWith(second.id);
  });

  it("the last article has no next one", () => {
    render(<ArticleScreen id={ARTICLES[ARTICLES.length - 1].id} onBack={vi.fn()} onOpen={vi.fn()} />);
    expect(screen.queryByText(/^Dalej:/)).toBeNull();
  });

  it("the list has every article and marks the read ones", () => {
    localStorage.setItem(articleReadKey(ARTICLES[1].id), "1");
    const onOpen = vi.fn();
    render(<KnowledgeScreen onBack={vi.fn()} onOpen={onOpen} />);
    expect(screen.getAllByTestId(/^article-row-/)).toHaveLength(ARTICLES.length);
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual(["Na początek", "Trening", "Odpoczynek", "Jedzenie"]);
    expect(screen.getByTestId(`article-row-${ARTICLES[0].id}`).textContent).not.toContain("przeczytany");
    expect(screen.getByTestId(`article-row-${ARTICLES[1].id}`).textContent).toContain("przeczytany");
    fireEvent.click(screen.getByTestId(`article-row-${ARTICLES[0].id}`));
    expect(onOpen).toHaveBeenCalledWith(ARTICLES[0].id);
  });
});
