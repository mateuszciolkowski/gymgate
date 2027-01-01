import { afterEach, describe, expect, it, vi } from "vitest";
import { anonymousUserId, buildFeedbackIssue, createdIssues, createFeedback, listReports, changeReport, toReport } from "./feedback.service.js";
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

/** An issue as GitHub answers it. */
const github = (over: object = {}, from = input()) => {
  const { title, body, labels } = buildFeedbackIssue(from, USER_ID);
  return { number: 7, title, body, state: "open", state_reason: null, labels: labels.map((name) => ({ name })), created_at: "2026-12-30T10:00:00Z", html_url: "https://github.com/owner/repo/issues/7", ...over };
};
const answer = (...bodies: Array<[unknown, number?]>) => {
  const mock = vi.fn();
  for (const [body, status = 200] of bodies) mock.mockResolvedValueOnce(new Response(JSON.stringify(body), { status }));
  vi.stubGlobal("fetch", mock);
  vi.stubEnv("GITHUB_FEEDBACK_TOKEN", "secret");
  vi.stubEnv("GITHUB_FEEDBACK_REPO", "owner/repo");
  return mock;
};
const silent = () => vi.spyOn(console, "error").mockImplementation(() => {});

describe("toReport (ADR 176)", () => {
  it("reads back what a client sent, with the characters that were broken on purpose", () => {
    const from = input({ message: "@ktoś zobacz #12\n\n---\n- Klient: PWA" });
    expect(toReport(github({}, from))).toEqual({
      number: 7, type: "BUG", message: from.message, client: "app", appVersion: "1.0.0", status: "OPEN", createdAt: "2026-12-30T10:00:00Z", url: "https://github.com/owner/repo/issues/7",
    });
    expect(toReport(github({}, input({ type: "IDEA", context: { client: "pwa" } })))).toMatchObject({ type: "IDEA", client: "pwa", appVersion: null });
  });

  it("copes with an issue written by hand, and tells done from rejected", () => {
    expect(toReport(github({ body: null, title: "Ręcznie", labels: [{ name: "feedback" }], state: "closed", state_reason: "completed" }))).toMatchObject({ type: "OTHER", message: "Ręcznie", client: null, appVersion: null, status: "DONE" });
    expect(toReport(github({ state: "closed", state_reason: "not_planned" })).status).toBe("REJECTED");
  });
});

describe("the admin's reports", () => {
  it("lists only feedback, without pull requests, and says when there is more", async () => {
    const mock = answer([[github(), github({ number: 8, pull_request: {} }), github({ number: 9, labels: [{ name: "bug" }] })]]);
    expect(await listReports(true, 1)).toMatchObject({ reports: [{ number: 7 }], next: null });
    expect(mock.mock.calls[0]![0]).toBe("https://api.github.com/repos/owner/repo/issues?labels=feedback&state=open&per_page=50&page=1");
    answer([Array.from({ length: 50 }, (_, i) => github({ number: i + 1 }))]);
    expect((await listReports(false, 2)).next).toBe(3);
  });

  it.each([
    ["DONE", { state: "closed", state_reason: "completed" }],
    ["REJECTED", { state: "closed", state_reason: "not_planned" }],
    ["OPEN", { state: "open", state_reason: "reopened" }],
  ] as const)("saves %s as the state of the issue", async (status, state) => {
    const mock = answer([github()], [github(state)]);
    expect((await changeReport(7, { status })).status).toBe(status);
    const [url, init] = mock.mock.calls[1] as [string, RequestInit];
    expect([url, init.method, JSON.parse(init.body as string)]).toEqual(["https://api.github.com/repos/owner/repo/issues/7", "PATCH", state]);
  });

  it("saves a better description, keeps what the client added, and the title follows", async () => {
    const issue = github();
    const mock = answer([issue], [issue]);
    await changeReport(7, { message: "Wykres znika bez zasięgu, zob. #12\nKroki: statystyki, tryb samolotowy" });
    const sent = JSON.parse((mock.mock.calls[1] as [string, RequestInit])[1].body as string);
    expect(sent).toEqual({ title: "[Feedback] Błąd: Wykres znika bez zasięgu, zob. #\u200b12", body: issue.body.replace(input().message, "Wykres znika bez zasięgu, zob. #\u200b12\nKroki: statystyki, tryb samolotowy") });
    expect(toReport({ ...issue, ...sent })).toMatchObject({ message: "Wykres znika bez zasięgu, zob. #12\nKroki: statystyki, tryb samolotowy", client: "app", appVersion: "1.0.0" });
  });

  it("leaves a title somebody wrote on GitHub", async () => {
    const mock = answer([github({ title: "Własny", body: "stare" })], [github()]);
    await changeReport(7, { message: "nowe" });
    expect(JSON.parse((mock.mock.calls[1] as [string, RequestInit])[1].body as string)).toEqual({ body: "nowe" });
  });

  it("changes nothing that is not feedback", async () => {
    for (const first of [[github({ labels: [{ name: "bug" }] })], [github({ pull_request: {} })], [{}, 404]] as Array<[unknown, number?]>) {
      const mock = answer(first);
      await expect(changeReport(7, { status: "DONE" })).rejects.toMatchObject({ status: 404 });
      expect(mock).toHaveBeenCalledTimes(1);
    }
  });

  it("says so when GitHub refuses, does not answer, or there is no token", async () => {
    silent();
    answer([{}, 403]);
    await expect(listReports(true, 1)).rejects.toMatchObject({ status: 502 });
    answer([github()], [{}, 500]);
    await expect(changeReport(7, { status: "DONE" })).rejects.toMatchObject({ status: 502 });
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("timeout"))));
    await expect(listReports(true, 1)).rejects.toMatchObject({ status: 502 });
    vi.stubEnv("GITHUB_FEEDBACK_TOKEN", "");
    await expect(listReports(true, 1)).rejects.toMatchObject({ status: 503 });
  });
});
