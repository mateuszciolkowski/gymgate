import { afterEach, describe, expect, it, vi } from "vitest";
import { anonymousUserId, buildFeedbackIssue, createdIssues, createFeedback } from "./feedback.service.js";
import type { CreateFeedbackInput } from "./feedback.schema.js";

const USER_ID = "3f1c2a9e-1111-4222-8333-944445555666";
const input = (over: Partial<CreateFeedbackInput> = {}): CreateFeedbackInput => ({
  type: "BUG",
  message: "Wykres się nie ładuje\nPo otwarciu statystyk",
  context: { client: "app", appVersion: "1.0.0", platform: "ios 18.2", screen: "stats" },
  ...over,
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  createdIssues.length = 0;
});

describe("buildFeedbackIssue", () => {
  it("labels by type, titles with the first line and lists the context", () => {
    const issue = buildFeedbackIssue(input(), USER_ID);
    expect(issue.labels).toEqual(["feedback", "bug"]);
    expect(issue.title).toBe("[Feedback] Błąd: Wykres się nie ładuje");
    expect(issue.body).toContain("- Klient: aplikacja");
    expect(issue.body).toContain("- Wersja: 1.0.0");
    expect(issue.body).toContain("- System: ios 18.2");
    expect(issue.body).toContain("- Ekran: stats");
    expect(issue.body).toContain(`\`${anonymousUserId(USER_ID)}\``);
    expect(buildFeedbackIssue(input({ type: "IDEA" }), USER_ID).labels).toEqual(["feedback", "enhancement"]);
    expect(buildFeedbackIssue(input({ type: "OTHER" }), USER_ID).labels).toEqual(["feedback", "question"]);
  });

  it("never carries the user id itself, and the anonymous id is short and stable", () => {
    const issue = buildFeedbackIssue(input(), USER_ID);
    expect(issue.body).not.toContain(USER_ID);
    expect(anonymousUserId(USER_ID)).toMatch(/^[0-9a-f]{10}$/);
    expect(anonymousUserId(USER_ID)).toBe(anonymousUserId(USER_ID));
  });

  it("breaks @mentions and #references in user text", () => {
    const issue = buildFeedbackIssue(input({ message: "@owner zobacz #12" }), USER_ID);
    expect(issue.title).not.toMatch(/@owner|#12/);
    expect(issue.body).not.toMatch(/@owner|#12/);
  });

  it("shortens a long first line in the title and fills missing context with a dash", () => {
    const issue = buildFeedbackIssue(input({ message: "a".repeat(100), context: { client: "pwa" } }), USER_ID);
    expect(issue.title).toBe(`[Feedback] Błąd: ${"a".repeat(59)}…`);
    expect(issue.body).toContain("- Klient: PWA");
    expect(issue.body).toContain("- Wersja: brak");
  });
});

describe("createFeedback", () => {
  it("collects the issue under NODE_ENV=test", async () => {
    await createFeedback(input(), USER_ID);
    expect(createdIssues).toHaveLength(1);
  });

  it("answers 503 in production without a token", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GITHUB_FEEDBACK_TOKEN", "");
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(createFeedback(input(), USER_ID)).rejects.toMatchObject({ status: 503 });
  });

  it("posts the issue to the configured repository with the token", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GITHUB_FEEDBACK_TOKEN", "secret");
    vi.stubEnv("GITHUB_FEEDBACK_REPO", "owner/repo");
    const fetchMock = vi.fn(async () => new Response("{}", { status: 201 }));
    vi.stubGlobal("fetch", fetchMock);
    await createFeedback(input(), USER_ID);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.github.com/repos/owner/repo/issues");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer secret");
    expect(JSON.parse(init.body as string).labels).toEqual(["feedback", "bug"]);
  });

  it("answers 502 when GitHub refuses", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("GITHUB_FEEDBACK_TOKEN", "secret");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("nope", { status: 401 })));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(createFeedback(input(), USER_ID)).rejects.toMatchObject({ status: 502 });
  });
});
